import twilio from 'twilio'

import { appUrl } from '@/lib/app-url'
import {
  findReceiptUserId,
  getWhatsAppConfig,
  sendWhatsAppMessage,
  whatsappAddress,
} from '@/lib/twilio-whatsapp'
import { getContact } from '@/lib/whatsapp-assistant/contact'
import {
  deservesTooLargeReply,
  tooLargeMessageSid,
} from '@/lib/whatsapp-assistant/too-large'

export const runtime = 'nodejs'

const PATH = '/api/twilio/erros'

/**
 * "Error webhook" do painel do Twilio. Um arquivo acima do limite não chega em
 * `/api/twilio/whatsapp`: só este aviso conta que alguém tentou enviá-lo.
 */
export async function POST(request: Request) {
  const signature = request.headers.get('x-twilio-signature')
  if (!signature) return new Response(null, { status: 403 })
  try {
    const config = getWhatsAppConfig()
    const params = Object.fromEntries(new URLSearchParams(await request.text()))
    // a assinatura usa o endereço cadastrado no painel, com ou sem "www"
    const signed = [
      appUrl(PATH),
      `https://${request.headers.get('host')}${PATH}`,
    ].some((url) =>
      twilio.validateRequest(config.authToken, signature, url, params),
    )
    if (!signed || params.AccountSid !== config.accountSid)
      return new Response(null, { status: 403 })

    const sid = tooLargeMessageSid(params.Payload)
    if (!sid) return new Response(null, { status: 204 })

    // o aviso traz só o código da mensagem; quem enviou está nela
    const message = await twilio(config.accountSid, config.authToken, {
      timeout: 8000,
    })
      .messages(sid)
      .fetch()
    const { from } = message
    if (
      !whatsappAddress.test(from) ||
      !deservesTooLargeReply(message, config.from)
    )
      return new Response(null, { status: 204 })

    const userId = await findReceiptUserId(config, from)
    const { t } = await getContact(from, userId)
    await sendWhatsAppMessage(
      config,
      from,
      userId ? t.fileTooLarge(appUrl('/?importar=fatura')) : t.notLinked,
    )
    return new Response(null, { status: 204 })
  } catch {
    // sem detalhes no registro: o erro pode trazer o número da pessoa
    console.error('Falha ao responder um arquivo grande demais no WhatsApp')
    return new Response(null, { status: 500 })
  }
}
