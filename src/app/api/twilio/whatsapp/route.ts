import { PlanAccessError, requirePlanAccess } from '@/lib/billing-access'
import { inngest } from '@/lib/inngest/client'
import {
  findReceiptUserId,
  getWhatsAppConfig,
  linkCommand,
  linkSenderWithCode,
  mediaSidPattern,
  messageSidPattern,
  receiptDocumentTypes,
  verifyWhatsAppSignature,
  whatsappAddress,
  whatsappReply,
} from '@/lib/twilio-whatsapp'
import { answerBillPaid } from '@/lib/bill-paid'
import { answerDebtor, debtorSender } from '@/lib/debtor-whatsapp'
import { leaveListByPhone, markEbookSent } from '@/lib/leads'
import { asksForEbook, asksToLeave, leadTexts } from '@/lib/lead-gifts'
import { leadGiftMessages } from '@/lib/lead-messages'
import { BILL_PAID } from '@/lib/notices'
import { appUrl } from '@/lib/app-url'
import { audioTypes, baseMediaType } from '@/lib/whatsapp-assistant/audio'
import {
  getContact,
  markLanguageAsked,
  saveLanguage,
} from '@/lib/whatsapp-assistant/contact'
import {
  answersAccountList,
  applyDraftAction,
  findPendingDraft,
} from '@/lib/whatsapp-assistant/drafts'
import { planLimitReply } from '@/lib/whatsapp-assistant/plan-limit'
import {
  answerCompanyOffer,
  openCompanyOffer,
} from '@/lib/whatsapp-assistant/company'
import {
  asksForLanguage,
  chatLanguageOf,
  isGreeting,
  normalizeReply,
  pickedLanguage,
  speaks,
  typedLanguage,
} from '@/lib/whatsapp-assistant/languages'
import { looksLikeQuestion } from '@/lib/whatsapp-assistant/question'
import { looksLikeRequest } from '@/lib/whatsapp-assistant/request'
import {
  parseCompanyReply,
  parseReply,
  sendConfirmation,
  sendLanguageQuestion,
  templateFor,
} from '@/lib/whatsapp-assistant/templates'
import { TEXTS } from '@/lib/whatsapp-assistant/texts'
import { claimWelcome } from '@/lib/whatsapp-assistant/welcome'

export const runtime = 'nodejs'

// o idioma existe só nos avisos: a conversa segue em inglês
const onlyAlerts =
  'Done! Your alerts will arrive in the language you chose. I don’t speak it in this chat yet, so I’ll use English here. To change it, send “language”.'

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

    const askLanguage = async (intro?: string) => {
      await sendLanguageQuestion(config, from, intro)
      await markLanguageAsked(from)
    }

    // lista da página pública: quem pede ainda não tem conta nem idioma escolhido
    if (params.NumMedia === '0') {
      const language = asksForEbook(params.Body)
      if (language) {
        await markEbookSent(from)
        return whatsappReply(undefined, leadGiftMessages(language))
      }
      // sem número próprio, os lembretes a quem deve saem por este
      const reminders =
        debtorSender()?.from === config.from
          ? await answerDebtor(from, params.Body)
          : null
      if (asksToLeave(params.Body)) {
        const left = await leaveListByPhone(from)
        if (left && !reminders) return whatsappReply(leadTexts[left].left)
      }
      if (reminders) return whatsappReply(reminders)
    }

    const command = params.NumMedia === '0' && linkCommand.exec(params.Body)
    if (command) {
      const result = await linkSenderWithCode(config, from, command[1])
      const userId = await findReceiptUserId(config, from)
      const contact = await getContact(from, userId)
      if (result !== 'linked')
        return whatsappReply(
          result === 'taken'
            ? contact.t.linkTaken
            : result === 'expiredPlan'
              ? planLimitReply(contact.t, 'expired', config)
              : contact.t.linkInvalid,
        )
      if (contact.chosen)
        return whatsappReply(
          `${contact.t.linked}\n\n${contact.t.howTo}`,
          await claimWelcome(config, userId, contact.t),
        )
      // o idioma escolhido antes de vincular passa a valer para a conta
      if (contact.saved) {
        await saveLanguage(from, userId, contact.saved)
        const t = TEXTS[chatLanguageOf(contact.saved)]
        return whatsappReply(
          `${t.linked}\n\n${t.howTo}`,
          await claimWelcome(config, userId, t),
        )
      }
      await askLanguage(contact.t.linked)
      return whatsappReply()
    }

    const userId = await findReceiptUserId(config, from)
    const contact = await getContact(from, userId)
    const { t, chat } = contact
    // arquivo acima do limite do WhatsApp: chega o aviso, mas não o documento
    if (
      params.NumMedia === '0' &&
      params.MessageType === 'document' &&
      !params.Body
    )
      return whatsappReply(t.pdfUnread(appUrl('/?importar=fatura')))

    const isText = params.NumMedia === '0'
    const pending = userId && isText ? await findPendingDraft(userId) : null

    if (isText) {
      // com um lançamento em aberto, números e nomes respondem a ele
      const language =
        pickedLanguage(params.ListId, params.ButtonPayload, params.Body) ??
        (contact.waiting && !pending
          ? typedLanguage(params.Body, { numbers: true })
          : null)
      if (language) {
        await saveLanguage(from, userId, language)
        const chosen = TEXTS[chatLanguageOf(language)]
        return whatsappReply(
          [
            speaks(language) ? chosen.languageSaved : onlyAlerts,
            userId ? chosen.howTo : chosen.notLinked,
          ].join('\n\n'),
          await claimWelcome(config, userId, chosen),
        )
      }
      if (asksForLanguage(params.Body)) {
        await askLanguage()
        return whatsappReply()
      }
    }

    // a primeira resposta a um número é a pergunta sobre o idioma. Quem só
    // cumprimentar de novo, sem ter escolhido, recebe a pergunta outra vez
    const firstContact = !contact.asked && !pending && !params.ButtonPayload
    if (
      !contact.chosen &&
      (firstContact || (contact.waiting && isText && isGreeting(params.Body)))
    ) {
      await askLanguage()
      // um pedido que já veio na primeira mensagem não pode se perder
      const hasRequest =
        !isText ||
        /\d/.test(params.Body ?? '') ||
        looksLikeRequest(params.Body) ||
        looksLikeQuestion(params.Body)
      if (!userId || !hasRequest) return whatsappReply()
    }
    if (!userId) return whatsappReply(t.notLinked)
    try {
      await requirePlanAccess(userId)
    } catch (error) {
      if (error instanceof PlanAccessError)
        return whatsappReply(planLimitReply(t, error.reason, config))
      throw error
    }

    // resposta aos botões (ou o mesmo texto digitado), ou um pedido em texto
    if (isText) {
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
      // conta do lembrete paga. Com um lançamento em aberto, "paguei" sozinho é
      // sobre ele, e o botão do lembrete continua valendo
      if (!params.ButtonPayload || params.ButtonPayload === BILL_PAID) {
        const answer = await answerBillPaid(userId, chat, {
          text,
          tapped: params.ButtonPayload === BILL_PAID,
          named: Boolean(pending),
        })
        if (answer) return whatsappReply(answer)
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
        t,
        params.ButtonPayload,
        params.Body,
        Boolean(pending),
      )
      if (companyAction) {
        const answer = await answerCompanyOffer(
          t,
          userId,
          companyAction,
          params.OriginalRepliedMessageSid,
        )
        if (answer) return whatsappReply(answer)
        if (params.ButtonPayload) return whatsappReply(t.company.offerExpired)
      }
      const template = pending
        ? templateFor(pending.kind, pending.direction)
        : null
      const action = parseReply(t, template, params.ButtonPayload, params.Body)
      if (!pending) {
        // botão antigo ou resposta solta ("ok"): não há o que confirmar
        if (params.ButtonPayload || action || !text) return whatsappReply(t.howTo)
        return await requestTransaction()
      }
      const choosingAccount = Boolean(
        (pending.data as { accountChoices?: unknown }).accountChoices,
      )
      // as buscas por palavras acima só conhecem o português. Nos outros
      // idiomas a IA decide se é um pedido novo; se não for, ela lembra que o
      // lançamento ainda espera resposta
      if (!action && chat !== 'pt' && text) {
        const normalized = normalizeReply(text)
        const isNewRequest =
          !choosingAccount ||
          (!answersAccountList(t, pending, text) &&
            (/[?？؟]/.test(text) ||
              (/\d/.test(normalized) && /[^\d\s]/.test(normalized))))
        if (isNewRequest) return await requestTransaction()
      }
      if (!action && !choosingAccount) return whatsappReply(t.stillPending)

      const outcome = await applyDraftAction(
        t,
        userId,
        pending,
        action,
        params.ButtonPayload ? undefined : params.Body,
        messageSid,
      )
      if (outcome.status === 'none') return whatsappReply(t.howTo)
      if (outcome.status === 'cancelled') return whatsappReply(t.cancelled)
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
            chat,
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
        chat,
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
      !(isAudio || receiptDocumentTypes.has(type)) ||
      !mediaSidPattern.test(mediaSid)
    )
      return whatsappReply(t.unsupportedMedia)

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
