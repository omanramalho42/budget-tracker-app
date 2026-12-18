import 'server-only'
import twilio from 'twilio'
import { z } from 'zod'

export const whatsappAddress = /^whatsapp:\+[1-9]\d{6,14}$/
export const messageSidPattern = /^(SM|MM)[a-fA-F0-9]{32}$/
const allowedSenders = z.record(z.string().uuid())

export const receiptImageTypes = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
])

export function getWhatsAppConfig() {
  const {
    TWILIO_ACCOUNT_SID: accountSid,
    TWILIO_AUTH_TOKEN: authToken,
    TWILIO_WHATSAPP_FROM: from,
    TWILIO_WHATSAPP_WEBHOOK_URL: webhookUrl,
    TWILIO_WHATSAPP_RECEIPT_USERS: usersJson,
  } = process.env

  if (
    !accountSid ||
    !/^AC[a-fA-F0-9]{32}$/.test(accountSid) ||
    !authToken ||
    !from ||
    !whatsappAddress.test(from) ||
    !webhookUrl ||
    !usersJson
  )
    throw new Error('Configuração do WhatsApp incompleta')

  const users = allowedSenders.parse(JSON.parse(usersJson))
  return { accountSid, authToken, from, webhookUrl, users }
}

export function whatsappReply(body?: string) {
  const response = new twilio.twiml.MessagingResponse()
  if (body) response.message(body)
  return new Response(response.toString(), {
    headers: {
      'Content-Type': 'text/xml; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  })
}

export function verifyWhatsAppSignature(
  config: ReturnType<typeof getWhatsAppConfig>,
  signature: string,
  params: Record<string, string>,
) {
  return twilio.validateRequest(
    config.authToken,
    signature,
    config.webhookUrl,
    params,
  )
}

export function sendWhatsAppMessage(
  config: ReturnType<typeof getWhatsAppConfig>,
  to: string,
  body: string,
) {
  return twilio(config.accountSid, config.authToken).messages.create({
    from: config.from,
    to,
    body,
  })
}
