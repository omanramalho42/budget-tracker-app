import { PlanAccessError, requirePlanAccess } from '@/lib/billing-access'
import { inngest } from '@/lib/inngest/client'
import {
  findReceiptUserId,
  getWhatsAppConfig,
  linkCommand,
  linkSenderWithCode,
  mediaSidPattern,
  messageSidPattern,
  receiptImageTypes,
  verifyWhatsAppSignature,
  whatsappAddress,
  whatsappReply,
} from '@/lib/twilio-whatsapp'
import { audioTypes, baseMediaType } from '@/lib/whatsapp-assistant/audio'
import {
  applyDraftAction,
  findPendingDraft,
} from '@/lib/whatsapp-assistant/drafts'
import {
  answerCompanyOffer,
  openCompanyOffer,
} from '@/lib/whatsapp-assistant/company'
import { howTo, stillPending } from '@/lib/whatsapp-assistant/messages'
import { looksLikeQuestion } from '@/lib/whatsapp-assistant/question'
import { looksLikeRequest } from '@/lib/whatsapp-assistant/request'
import {
  parseCompanyReply,
  parseReply,
  sendConfirmation,
  templateFor,
} from '@/lib/whatsapp-assistant/templates'

export const runtime = 'nodejs'

const cancelled = 'Tudo bem, descartei esse lançamento. Nada foi registrado.'

const offerExpired =
  'Essa oferta de cadastro expirou. Você pode cadastrar a empresa pelo CNPJ em Gerenciar > Empresas no app.'

const notLinked =
  'Este número ainda não está vinculado a uma conta. No app, abra Gerenciar > WhatsApp, gere um código e envie "VINCULAR <código>" para cá.'

const linkReplies = {
  expiredPlan: 'Seu acesso ao WhatsApp terminou. Consulte Planos e créditos no aplicativo.',
  linked:
    'Número vinculado! Agora é só contar por texto ou áudio o que gastou ou recebeu, como “almocei e gastei 25 reais”, ou enviar a foto do cupom ou da nota fiscal. Também pode perguntar “quanto gastei ontem?”.',
  invalid:
    'Código inválido ou expirado. Gere um novo em Gerenciar > WhatsApp no app.',
  taken:
    'Este número já está vinculado a outra conta. Desvincule-o por lá antes de usar este código.',
}

export async function POST(request: Request) {
  const signature = request.headers.get('x-twilio-signature')
  if (!signature) return new Response(null, { status: 403 })
  if (
    request.headers.get('content-type')?.split(';')[0] !==
    'application/x-www-form-urlencoded'
  )
    return new Response(null, { status: 415 })

  try {
    const config = getWhatsAppConfig()
    const form = new URLSearchParams(await request.text())
    const params = Object.fromEntries(form)
    if (
      Object.keys(params).length !== Array.from(form.keys()).length ||
      !verifyWhatsAppSignature(config, signature, params) ||
      params.AccountSid !== config.accountSid ||
      params.To !== config.from
    )
      return new Response(null, { status: 403 })

    const {
      From: from,
      MessageSid: messageSid,
      MediaUrl0: mediaUrl,
      MediaContentType0: mediaType,
    } = params
    if (!whatsappAddress.test(from)) return whatsappReply()

    const command = params.NumMedia === '0' && linkCommand.exec(params.Body)
    if (command) {
      const result = await linkSenderWithCode(config, from, command[1])
      return whatsappReply(linkReplies[result])
    }

    const userId = await findReceiptUserId(config, from)
    if (!userId) return whatsappReply(notLinked)
    try {
      await requirePlanAccess(userId)
    } catch (error) {
      if (error instanceof PlanAccessError) return whatsappReply(error.message)
      throw error
    }

    // resposta aos botões (ou o mesmo texto digitado), ou um pedido em texto
    if (params.NumMedia === '0') {
      const pending = await findPendingDraft(userId)
      const text = params.Body?.trim()
      const requestTransaction = async () => {
        if (!messageSidPattern.test(messageSid))
          return new Response(null, { status: 400 })
        await inngest.send({
          id: `twilio-request-${messageSid}`,
          name: 'app/whatsapp.request.received',
          data: { from, userId, messageSid, text, source: 'text' },
        })
        return whatsappReply()
      }
      // antes das respostas: "paguei 30 no uber" não é "paguei", nem
      // "pode registrar 20 reais" é um "pode". Perguntas também passam na
      // frente, sem descartar o lançamento que aguarda confirmação
      if (
        !params.ButtonPayload &&
        (looksLikeRequest(text) || looksLikeQuestion(text))
      )
        return await requestTransaction()
      // cadastro da empresa, oferecido depois de um gasto confirmado
      const companyAction = parseCompanyReply(
        params.ButtonPayload,
        params.Body,
        Boolean(pending),
      )
      if (companyAction) {
        const answer = await answerCompanyOffer(
          userId,
          companyAction,
          params.OriginalRepliedMessageSid,
        )
        if (answer) return whatsappReply(answer)
        if (params.ButtonPayload) return whatsappReply(offerExpired)
      }
      const template = pending
        ? templateFor(pending.kind, pending.direction)
        : null
      const action = parseReply(template, params.ButtonPayload, params.Body)
      if (!pending) {
        // botão antigo ou resposta solta ("ok"): não há o que confirmar
        if (params.ButtonPayload || action || !text) return whatsappReply(howTo)
        return await requestTransaction()
      }
      const choosingAccount = Boolean(
        (pending.data as { accountChoices?: unknown }).accountChoices,
      )
      if (!action && !choosingAccount) return whatsappReply(stillPending)

      const outcome = await applyDraftAction(
        userId,
        pending,
        action,
        params.ButtonPayload ? undefined : params.Body,
        messageSid,
      )
      if (outcome.status === 'none') return whatsappReply(howTo)
      if (outcome.status === 'cancelled') return whatsappReply(cancelled)
      if (outcome.status === 'choose_account')
        return whatsappReply(outcome.reply)
      if (outcome.status === 'confirmed') {
        if (!outcome.companyOffer) return whatsappReply(outcome.reply)
        // o gasto já foi salvo: se os botões falharem, responde só com isso
        try {
          const sent = await sendConfirmation(
            config,
            from,
            'save_company',
            `${outcome.reply}\n\n${outcome.companyOffer}`,
          )
          const open = () => openCompanyOffer(pending.id, sent.sid)
          // sem abrir a oferta, os botões já enviados não valeriam
          await open().catch(open).catch(() =>
            console.error('Falha ao abrir a oferta de cadastro da empresa'),
          )
          return whatsappReply()
        } catch {
          return whatsappReply(outcome.reply)
        }
      }
      // inverteu gasto/entrada: reenvia o resumo com os botões do outro tipo
      await sendConfirmation(
        config,
        from,
        templateFor(outcome.kind, outcome.direction),
        outcome.summary,
      )
      return whatsappReply()
    }
    if (!messageSidPattern.test(messageSid))
      return new Response(null, { status: 400 })

    const mediaPath = `https://api.twilio.com/2010-04-01/Accounts/${config.accountSid}/Messages/${messageSid}/Media/`
    const mediaSid = mediaUrl?.startsWith(mediaPath)
      ? mediaUrl.slice(mediaPath.length)
      : ''
    const type = baseMediaType(mediaType)
    const isAudio = audioTypes.has(type)
    if (
      params.NumMedia !== '1' ||
      !(isAudio || receiptImageTypes.has(type)) ||
      !mediaSidPattern.test(mediaSid)
    )
      return whatsappReply(
        'Envie um áudio dizendo o que você gastou ou recebeu, ou uma foto legível do documento (cupom, nota fiscal, fatura ou comprovante) em JPG, PNG ou WEBP.',
      )

    if (isAudio) {
      await inngest.send({
        id: `twilio-audio-${messageSid}`,
        name: 'app/whatsapp.audio.received',
        data: { from, userId, messageSid, mediaSid },
      })
      return whatsappReply()
    }

    await inngest.send({
      id: `twilio-receipt-${messageSid}`,
      name: 'app/whatsapp.receipt.received',
      data: {
        from,
        userId,
        messageSid,
        mediaSid,
        mediaType: type,
      },
    })
    return whatsappReply()
  } catch {
    console.error('Falha ao aceitar o webhook de recibos do WhatsApp')
    return new Response(null, { status: 503 })
  }
}
