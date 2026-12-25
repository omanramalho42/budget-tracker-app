import 'server-only'
import { createHmac, randomUUID } from 'node:crypto'
import { isLanguage, type Region } from '@/i18n/config'
import { inngest } from '@/lib/inngest/client'
import { phoneVariants, RESEND_AFTER_MS } from '@/lib/lead-gifts'
import { prisma } from '@/lib/prisma'

const HOUR = 3_600_000
const REQUESTS_PER_HOUR = 5

/** Conta o pedido e responde se este IP ainda está dentro do limite. */
export async function withinLimit(ip: string) {
  const ipHash = createHmac('sha256', process.env.CLERK_SECRET_KEY ?? '')
    .update(ip)
    .digest('hex')
  const now = Date.now()
  await prisma.leadRequest.deleteMany({
    where: { createdAt: { lt: new Date(now - 24 * HOUR) } },
  })
  // grava antes de contar: pedidos simultâneos também entram na conta
  const { id } = await prisma.leadRequest.create({ data: { ipHash } })
  const recent = await prisma.leadRequest.count({
    where: { ipHash, createdAt: { gt: new Date(now - HOUR) } },
  })
  if (recent <= REQUESTS_PER_HOUR) return true
  await prisma.leadRequest.deleteMany({ where: { id } })
  return false
}

/** Guarda o contato e agenda os envios. Responde false se houve pedidos demais. */
export async function joinList(
  contact: { email: string; phone: string; ip: string },
  { language, country }: Region,
) {
  if (!(await withinLimit(contact.ip))) return false
  const data = {
    phone: contact.phone,
    language,
    country,
    consentAt: new Date(),
    unsubscribedAt: null,
  }
  const lead = await prisma.lead.upsert({
    where: { email: contact.email },
    create: { ...data, email: contact.email, token: randomUUID() },
    update: data,
    select: { id: true },
  })
  await inngest.send({ name: 'app/lead.joined', data: { leadId: lead.id } })
  return true
}

/** Sair duas vezes, ou com um código que não existe, não é erro. */
export async function leaveList(token: string) {
  const left = {
    where: { token, unsubscribedAt: null },
    data: { unsubscribedAt: new Date() },
  }
  // o código é de uma lista só: a do ebook ou a do diagnóstico
  await prisma.lead.updateMany(left)
  await prisma.diagnosisLead.updateMany(left)
}

const fromSender = (from: string) => ({
  phone: { in: phoneVariants(from.replace('whatsapp:', '')) },
})

/** Idioma de quem saiu, ou null se o número não está na lista. */
export async function leaveListByPhone(from: string) {
  const where = { ...fromSender(from), unsubscribedAt: null }
  const lead = await prisma.lead.findFirst({ where, select: { language: true } })
  if (!lead) return null
  await prisma.lead.updateMany({ where, data: { unsubscribedAt: new Date() } })
  return isLanguage(lead.language) ? lead.language : 'pt'
}

/** Um número só, com ou sem o nono dígito. */
const deliveryKey = (phone: string) => phoneVariants(phone)[0]

export async function ebookSentRecently(phone: string) {
  const delivery = await prisma.leadWhatsApp.findUnique({
    where: { phone: deliveryKey(phone) },
  })
  return (
    delivery !== null &&
    Date.now() - delivery.sentAt.getTime() < RESEND_AFTER_MS
  )
}

/** Vale para o envio automático e para quem pediu pela conversa. */
export async function markEbookSent(from: string) {
  const phone = deliveryKey(from.replace('whatsapp:', ''))
  const sentAt = new Date()
  await prisma.leadWhatsApp.upsert({
    where: { phone },
    create: { phone, sentAt },
    update: { sentAt },
  })
}
