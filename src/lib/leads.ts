import 'server-only'
import { createHmac, randomUUID } from 'node:crypto'
import { isLanguage, type Region } from '@/i18n/config'
import { inngest } from '@/lib/inngest/client'
import { phoneVariants } from '@/lib/lead-gifts'
import { prisma } from '@/lib/prisma'

const HOUR = 3_600_000
const REQUESTS_PER_HOUR = 5

/** Guarda o contato e agenda os envios. Responde false se houve pedidos demais. */
export async function joinList(
  contact: { email: string; phone: string; ip: string },
  { language, country }: Region,
) {
  const ipHash = createHmac('sha256', process.env.CLERK_SECRET_KEY ?? '')
    .update(contact.ip)
    .digest('hex')
  const now = new Date()
  const recent = await prisma.lead.count({
    where: { ipHash, requestedAt: { gt: new Date(now.getTime() - HOUR) } },
  })
  if (recent >= REQUESTS_PER_HOUR) return false

  const data = {
    phone: contact.phone,
    language,
    country,
    ipHash,
    requestedAt: now,
    consentAt: now,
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
  await prisma.lead.updateMany({
    where: { token, unsubscribedAt: null },
    data: { unsubscribedAt: new Date() },
  })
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

/** A pessoa pediu pela conversa: o envio automático não precisa repetir. */
export async function markEbookSent(from: string) {
  await prisma.lead.updateMany({
    where: fromSender(from),
    data: { whatsappSentAt: new Date() },
  })
}
