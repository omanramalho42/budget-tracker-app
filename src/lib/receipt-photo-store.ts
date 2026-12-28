import 'server-only'
import { cloudinary } from '@/lib/cloudinary.config'
import { MAX_UPLOAD_BYTES } from '@/lib/compress-image'
import { prisma } from '@/lib/prisma'
import { getWhatsAppConfig, receiptImageTypes } from '@/lib/twilio-whatsapp'
import { downloadMedia, listMedia } from '@/lib/whatsapp-assistant/media'
import { shiftDay } from '@/lib/whatsapp-assistant/question'
import {
  isReceiptPhoto,
  matchesReceipt,
  whatsappMessageOf,
  type ReceiptFilter,
} from './receipt-photos'

export function uploadReceiptPhoto(bytes: Buffer) {
  return new Promise<string>((resolve, reject) => {
    cloudinary.uploader
      .upload_stream(
        { folder: 'receipts', resource_type: 'image' },
        (error, result) =>
          error || !result ? reject(error) : resolve(result.secure_url),
      )
      .end(bytes)
  })
}

/**
 * Guarda a foto enviada pelo WhatsApp nos lançamentos que saíram dela e devolve
 * o endereço. Null se a mensagem não tem mais foto.
 */
export async function keepWhatsAppPhoto(userId: string, messageSid: string) {
  const fingerprint = `whatsapp:${messageSid}`
  // parcelas e itens de fatura levam um sufixo depois da mensagem
  const fromMessage = {
    userId,
    OR: [{ fingerprint }, { fingerprint: { startsWith: `${fingerprint}:` } }],
  }
  const kept = await prisma.transaction.findFirst({
    where: { ...fromMessage, receiptUrl: { not: null } },
    select: { receiptUrl: true },
  })
  if (kept) return kept.receiptUrl

  const config = getWhatsAppConfig()
  const media = (await listMedia(config, messageSid)).find(({ type }) =>
    receiptImageTypes.has(type),
  )
  const photo =
    media &&
    (await downloadMedia(config, messageSid, media.sid, {
      types: receiptImageTypes,
      maxBytes: MAX_UPLOAD_BYTES,
    }))
  if (!photo) return null
  const receiptUrl = await uploadReceiptPhoto(photo.bytes)
  await prisma.transaction.updateMany({
    where: { ...fromMessage, receiptUrl: null },
    data: { receiptUrl },
  })
  return receiptUrl
}

export type FoundReceipt = {
  transactionId: string
  url: string
  description: string
  amount: number
  /** AAAA-MM-DD */
  date: string
}

/**
 * As fotos dos lançamentos que combinam com o pedido, da mais nova para a mais
 * antiga. `more` conta as que passaram do limite e `failed`, as que existem mas
 * não abriram agora.
 */
export async function findReceipts(
  userId: string,
  filter: ReceiptFilter & {
    from?: string | null
    to?: string | null
    accountIds?: string[]
  },
  limit: number,
) {
  const rows = await prisma.transaction.findMany({
    where: {
      userId,
      isActive: true,
      OR: [
        { receiptUrl: { not: null } },
        { fingerprint: { startsWith: 'whatsapp:' } },
      ],
      date: {
        ...(filter.from && { gte: new Date(`${filter.from}T00:00:00Z`) }),
        ...(filter.to && {
          lt: new Date(`${shiftDay(filter.to, 1)}T00:00:00Z`),
        }),
      },
      ...(filter.accountIds && { accountId: { in: filter.accountIds } }),
    },
    select: {
      id: true,
      description: true,
      sourceRefLabel: true,
      amount: true,
      date: true,
      receiptUrl: true,
      fingerprint: true,
      category: { select: { name: true } },
      items: { select: { name: true } },
    },
    orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
  })
  const matching = rows.filter((row) => matchesReceipt(row, filter))

  // pelo WhatsApp também se lança por texto e áudio, que não têm foto
  const messages = matching.flatMap((row) =>
    row.receiptUrl ? [] : (whatsappMessageOf(row.fingerprint) ?? []),
  )
  const drafts = await prisma.whatsAppDraft.findMany({
    where: { userId, messageSid: { in: messages }, kind: { not: 'message' } },
    select: { messageSid: true },
  })
  const withPhoto = new Set(drafts.map(({ messageSid }) => messageSid))

  // parcelas e faturas repetem a mesma foto em vários lançamentos
  const photos = new Map<string, (typeof rows)[number]>()
  for (const row of matching) {
    const message = whatsappMessageOf(row.fingerprint)
    const key = isReceiptPhoto(row.receiptUrl)
      ? row.receiptUrl
      : !row.receiptUrl && message && withPhoto.has(message)
        ? message
        : null
    if (key && !photos.has(key)) photos.set(key, row)
  }

  const receipts: FoundReceipt[] = []
  let failed = 0
  const chosen = Array.from(photos.values()).slice(0, limit)
  for (const row of chosen) {
    let url = row.receiptUrl
    if (!url) {
      try {
        // lançamentos de antes de a foto ser guardada na confirmação
        url = await keepWhatsAppPhoto(
          userId,
          whatsappMessageOf(row.fingerprint)!,
        )
      } catch {
        console.error('Falha ao recuperar a foto de um comprovante do WhatsApp')
        failed++
        continue
      }
    }
    if (!isReceiptPhoto(url)) continue
    receipts.push({
      transactionId: row.id,
      url,
      description: row.description,
      amount: row.amount,
      date: row.date.toISOString().slice(0, 10),
    })
  }
  return { receipts, failed, more: photos.size - chosen.length }
}
