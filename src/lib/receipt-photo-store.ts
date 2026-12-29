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
  MAX_RECEIPTS,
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
  /** Um dos dois: a foto do lançamento ou o comprovante do produto. */
  transactionId: string | null
  proofId: string | null
  /** Só nos comprovantes de produtos. */
  kind: string | null
  url: string
  description: string
  amount: number
  /** AAAA-MM-DD */
  date: string
}

/** Nota e recibo dos produtos comprados, mesmo sem lançamento. */
async function findProofs(
  userId: string,
  filter: Parameters<typeof findReceipts>[1],
) {
  const products = await prisma.wishItem.findMany({
    where: {
      userId,
      status: 'bought',
      proofs: { some: {} },
      boughtAt: {
        ...(filter.from && { gte: new Date(`${filter.from}T00:00:00Z`) }),
        ...(filter.to && {
          lt: new Date(`${shiftDay(filter.to, 1)}T00:00:00Z`),
        }),
      },
      ...(filter.accountIds && {
        transaction: { accountId: { in: filter.accountIds } },
      }),
    },
    include: {
      // a nota vem antes do recibo
      proofs: { orderBy: [{ kind: 'asc' }, { createdAt: 'asc' }] },
      transaction: { select: { category: { select: { name: true } } } },
    },
    orderBy: { boughtAt: 'desc' },
  })
  return products.filter((product) =>
    matchesReceipt(
      {
        description: `${product.title} ${product.description ?? ''}`,
        sourceRefLabel: product.merchant,
        amount: product.price,
        category: product.transaction?.category ?? { name: '' },
        items: [],
      },
      filter,
    ),
  )
}

/**
 * As fotos dos lançamentos e dos produtos comprados que combinam com o pedido,
 * da mais nova para a mais antiga. `limit` conta compras: a nota e o recibo do
 * mesmo produto vêm juntos, sem passar de `maxPhotos`. `more` conta as compras
 * que ficaram de fora e `failed`, as fotos que existem mas não abriram agora.
 */
export async function findReceipts(
  userId: string,
  filter: ReceiptFilter & {
    from?: string | null
    to?: string | null
    accountIds?: string[]
  },
  limit: number,
  maxPhotos = MAX_RECEIPTS,
) {
  const products = await findProofs(userId, filter)
  const proofUrls = new Set(
    products.flatMap(({ proofs }) => proofs.map(({ url }) => url)),
  )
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
    // a foto do produto já traz o nome dele e o outro comprovante
    if (key && !photos.has(key) && !proofUrls.has(key)) photos.set(key, row)
  }

  const day = (date: Date) => date.toISOString().slice(0, 10)
  const purchases = [
    ...Array.from(photos.values(), (row) => ({ date: row.date, row })),
    ...products.map((product) => ({ date: product.boughtAt!, product })),
  ].sort((a, b) => b.date.getTime() - a.date.getTime())

  const receipts: FoundReceipt[] = []
  let failed = 0
  let used = 0
  for (const purchase of purchases.slice(0, limit)) {
    if (receipts.length >= maxPhotos) break
    used++
    if ('product' in purchase) {
      const { title, price, proofs } = purchase.product
      for (const proof of proofs)
        if (receipts.length < maxPhotos && isReceiptPhoto(proof.url))
          receipts.push({
            transactionId: null,
            proofId: proof.id,
            kind: proof.kind,
            url: proof.url,
            description: title,
            amount: price,
            date: day(purchase.date),
          })
      continue
    }
    const { row } = purchase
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
      proofId: null,
      kind: null,
      url,
      description: row.description,
      amount: row.amount,
      date: day(row.date),
    })
  }
  return { receipts, failed, more: purchases.length - used }
}
