import 'server-only'
import { randomInt } from 'node:crypto'
import twilio from 'twilio'
import { z } from 'zod'

import { PlanAccessError, requirePlanAccess } from '@/lib/billing-access'
import { prisma } from '@/lib/prisma'

export const whatsappAddress = /^whatsapp:\+[1-9]\d{6,14}$/
export const messageSidPattern = /^(SM|MM)[a-fA-F0-9]{32}$/
export const mediaSidPattern = /^ME[a-fA-F0-9]{32}$/
const allowedSenders = z.record(z.string().uuid())

export const receiptImageTypes = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
])

/** Fatura do banco costuma vir em PDF. */
export const receiptDocumentTypes = new Set([
  ...Array.from(receiptImageTypes),
  'application/pdf',
])
/** O serviço de WhatsApp costuma recusar antes disso. */
export const MAX_PDF_BYTES = 32 * 1024 * 1024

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
    !webhookUrl
  )
    throw new Error('Configuração do WhatsApp incompleta')

  // Vínculos fixos opcionais (legado). O caminho normal é o vínculo feito
  // pelo próprio usuário em Gerenciar, gravado em User.whatsappNumber.
  const users = usersJson ? allowedSenders.parse(JSON.parse(usersJson)) : {}
  return { accountSid, authToken, from, webhookUrl, users }
}

export function whatsappReply(
  body?: string,
  media?: { url: string; caption: string } | { url: string; caption: string }[] | null,
) {
  const response = new twilio.twiml.MessagingResponse()
  if (body) response.message(body)
  for (const { url, caption } of [media ?? []].flat()) {
    const message = response.message('')
    if (caption) message.body(caption)
    message.media(url)
  }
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
  mediaUrl?: string,
) {
  return twilio(config.accountSid, config.authToken).messages.create({
    from: config.from,
    to,
    body,
    ...(mediaUrl && { mediaUrl: [mediaUrl] }),
  })
}

export type WhatsAppConfig = ReturnType<typeof getWhatsAppConfig>

/** Usuário interno vinculado ao remetente, ou null se não houver vínculo. */
export async function findReceiptUserId(config: WhatsAppConfig, from: string) {
  if (!whatsappAddress.test(from)) return null
  if (Object.hasOwn(config.users, from)) return config.users[from]
  const user = await prisma.user.findUnique({
    where: { whatsappNumber: from },
    select: { id: true },
  })
  return user?.id ?? null
}

// Sem 0/O, 1/I/L para facilitar a digitação no celular
const linkCodeAlphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
export const LINK_CODE_TTL_MS = 15 * 60 * 1000
export const linkCommand = /^\s*vincular\s+([a-z0-9]{6})\s*$/i

export function generateLinkCode() {
  return Array.from(
    { length: 6 },
    () => linkCodeAlphabet[randomInt(linkCodeAlphabet.length)],
  ).join('')
}

/**
 * Vincula o remetente à conta dona do código. O usuário prova que controla o
 * número ao enviar o código gerado no app a partir dele.
 */
export async function linkSenderWithCode(
  config: WhatsAppConfig,
  from: string,
  rawCode: string,
) {
  const code = rawCode.toUpperCase()
  const owner = await prisma.user.findUnique({
    where: { whatsappLinkCode: code },
    select: { id: true },
  })
  if (!owner) return 'invalid' as const
  try {
    await requirePlanAccess(owner.id)
  } catch (error) {
    if (error instanceof PlanAccessError) return 'expiredPlan' as const
    throw error
  }

  // um vínculo fixo do servidor para outra conta prevalece sobre o código
  if (Object.hasOwn(config.users, from) && config.users[from] !== owner.id)
    return 'taken' as const

  const current = await prisma.user.findUnique({
    where: { whatsappNumber: from },
    select: { id: true },
  })
  if (current && current.id !== owner.id) return 'taken' as const

  try {
    // consome o código de forma atômica: só um envio pode usá-lo, e só se
    // ainda for válido (não expirou nem foi trocado/desvinculado no meio tempo)
    const { count } = await prisma.user.updateMany({
      where: {
        id: owner.id,
        whatsappLinkCode: code,
        whatsappLinkCodeExpiresAt: { gt: new Date() },
      },
      data: {
        whatsappNumber: from,
        whatsappLinkedAt: new Date(),
        whatsappWelcomedAt: null,
        whatsappLinkCode: null,
        whatsappLinkCodeExpiresAt: null,
      },
    })
    if (count === 0) return 'invalid' as const
  } catch (error) {
    // outro usuário vinculou o mesmo número no meio tempo
    if ((error as { code?: string })?.code === 'P2002') return 'taken' as const
    throw error
  }
  return 'linked' as const
}

/** Números vinculados a este usuário por TWILIO_WHATSAPP_RECEIPT_USERS. */
export function fixedSendersFor(userId: string) {
  const usersJson = process.env.TWILIO_WHATSAPP_RECEIPT_USERS
  if (!usersJson) return []
  const users = allowedSenders.safeParse(JSON.parse(usersJson))
  if (!users.success) return []
  return Object.entries(users.data)
    .filter(([, id]) => id === userId)
    .map(([from]) => from)
}

/** "whatsapp:+14155238886" → "14155238886", para links wa.me */
export function whatsappDigits(address: string) {
  return address.replace(/^whatsapp:\+/, '')
}
