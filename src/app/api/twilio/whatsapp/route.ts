import { inngest } from '@/lib/inngest/client'
import {
  findReceiptUserId,
  getWhatsAppConfig,
  linkCommand,
  linkSenderWithCode,
  messageSidPattern,
  receiptImageTypes,
  verifyWhatsAppSignature,
  whatsappAddress,
  whatsappReply,
} from '@/lib/twilio-whatsapp'

export const runtime = 'nodejs'

const notLinked =
  'Este número ainda não está vinculado a uma conta. No app, abra Gerenciar > WhatsApp, gere um código e envie "VINCULAR <código>" para cá.'

const linkReplies = {
  linked:
    'Número vinculado! Agora é só enviar a foto do cupom ou da nota fiscal que eu registro a despesa.',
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
    if (!messageSidPattern.test(messageSid))
      return new Response(null, { status: 400 })

    const mediaPath = `https://api.twilio.com/2010-04-01/Accounts/${config.accountSid}/Messages/${messageSid}/Media/`
    const mediaSid = mediaUrl?.startsWith(mediaPath)
      ? mediaUrl.slice(mediaPath.length)
      : ''
    if (
      params.NumMedia !== '1' ||
      !receiptImageTypes.has(mediaType) ||
      !/^ME[a-fA-F0-9]{32}$/.test(mediaSid)
    )
      return whatsappReply(
        'Envie uma foto legível do cupom ou da nota fiscal em JPG, PNG ou WEBP.',
      )

    await inngest.send({
      id: `twilio-receipt-${messageSid}`,
      name: 'app/whatsapp.receipt.received',
      data: {
        from,
        userId,
        messageSid,
        mediaSid,
        mediaType,
      },
    })
    return whatsappReply()
  } catch {
    console.error('Falha ao aceitar o webhook de recibos do WhatsApp')
    return new Response(null, { status: 503 })
  }
}
