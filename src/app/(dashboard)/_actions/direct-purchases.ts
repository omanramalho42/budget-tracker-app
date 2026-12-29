'use server'

import { redirect } from 'next/navigation'

import { chatPhotoTypes, storeChatPhoto } from '@/lib/assistant/chat-photo'
import { sessionUserId } from '@/lib/assistant/session'
import { notifyBudgetAfterExpense } from '@/lib/budget-after-write'
import { isValidCnpj } from '@/lib/cnpj'
import { recordCategoryChoice } from '@/lib/company-search'
import { MAX_UPLOAD_BYTES } from '@/lib/compress-image'
import { purchaseItems } from '@/lib/direct-purchase'
import { prisma } from '@/lib/prisma'
import { isReceiptPhoto } from '@/lib/receipt-photos'
import { formatDay, parseDay } from '@/lib/reminders'
import { findExpense, itemRows, linkStore } from '@/lib/services/purchase-store'
import { requestPriceSync } from '@/lib/shared-prices'
import { uncategorized } from '@/lib/uncategorized'
import { updateTransactionHistory } from '@/lib/update-transaction-history'
import { todayInBrazil } from '@/lib/whatsapp-assistant/understand'
import { addMonths, MAX_PROOFS, MAX_WISHES } from '@/lib/wishes'
import {
  AddPurchaseSchema,
  ApplyInvoiceSchema,
  EditPurchaseSchema,
  type AddPurchaseInput,
  type ApplyInvoiceInput,
  type EditPurchaseInput,
} from '@/schema/direct-purchase'
import { WishIdSchema } from '@/schema/wish'

async function requireUserId() {
  const userId = await sessionUserId()
  if (!userId) redirect('/sign-in')
  return userId
}

/**
 * Registra um produto já comprado, sem busca nem desejo. `full` avisa que a
 * lista chegou ao limite e `linked`, que o gasto já lançado foi encontrado.
 */
export async function AddPurchase(form: AddPurchaseInput) {
  const { items: scanned, ...input } = AddPurchaseSchema.parse(form)
  const userId = await requireUserId()
  if (input.date > todayInBrazil()) throw new Error('Future date')
  if ((await prisma.wishItem.count({ where: { userId } })) >= MAX_WISHES)
    return { full: true as const }
  const { title, price, merchant, cnpj, invoiceUrl } = input
  const settings = await prisma.userSettings.findUnique({
    where: { userId },
    select: { currency: true },
  })
  const currency = settings?.currency || 'BRL'
  const date = parseDay(input.date)
  const items = scanned.length ? scanned : purchaseItems(title, price, [], 0)
  const receiptUrl = isReceiptPhoto(invoiceUrl) ? invoiceUrl : null

  const { id, transactionId, category } = await prisma.$transaction(
    async (tx) => {
      let transactionId: string | null = null
      let category = ''
      if (input.record) {
        if (
          input.accountId &&
          !(await tx.bankAccount.findFirst({
            where: { id: input.accountId, userId, currency },
            select: { id: true },
          }))
        )
          throw new Error('Account not found')
        const row =
          (input.category &&
            (await tx.category.findFirst({
              where: { userId, type: 'expanse', name: input.category },
            }))) ||
          (await uncategorized(userId, 'expanse', tx))
        const transaction = await tx.transaction.create({
          data: {
            userId,
            type: 'expanse',
            amount: input.total,
            // a nota pode ter outros produtos além deste
            description: items.length > 1 && merchant ? merchant : title,
            date,
            categoryId: row.id,
            categoryIcon: row.icon,
            accountId: input.accountId,
            receiptUrl,
            sourceApp: cnpj ? 'receipt' : 'wish',
            sourceRefId: cnpj || null,
            sourceRefLabel: merchant || null,
            ...(cnpj && { items: { create: itemRows(items) } }),
          },
        })
        await updateTransactionHistory(tx, userId, [transaction], 1)
        transactionId = transaction.id
        category = row.name
      } else {
        transactionId = await findExpense(tx, userId, input.total, input.date)
        if (transactionId) {
          if (cnpj)
            await linkStore(tx, userId, transactionId, {
              cnpj,
              merchant,
              items,
            })
          if (receiptUrl)
            await tx.transaction.updateMany({
              where: { id: transactionId, receiptUrl: null },
              data: { receiptUrl },
            })
        }
      }
      const wish = await tx.wishItem.create({
        data: {
          userId,
          title,
          description: input.description || null,
          price,
          currency,
          merchant: merchant || null,
          status: 'bought',
          remind: false,
          nextAskAt: date,
          boughtAt: date,
          warrantyUntil: input.warrantyMonths
            ? parseDay(addMonths(input.date, input.warrantyMonths))
            : null,
          transactionId,
          ...(receiptUrl && {
            proofs: { create: { kind: 'invoice', url: receiptUrl } },
          }),
        },
        select: { id: true },
      })
      return { id: wish.id, transactionId, category }
    },
  )
  if (cnpj && transactionId) {
    if (category) await recordCategoryChoice(userId, cnpj, category)
    await requestPriceSync(userId)
  }
  if (input.record) await notifyBudgetAfterExpense(userId)
  return { id, linked: !input.record && Boolean(transactionId) }
}

/** Muda os dados de um produto comprado. O valor do gasto não muda aqui. */
export async function EditPurchase(form: EditPurchaseInput) {
  const input = EditPurchaseSchema.parse(form)
  const userId = await requireUserId()
  const linked = await prisma.$transaction(async (tx) => {
    const wish = await tx.wishItem.findFirst({
      where: { id: input.id, userId, status: 'bought' },
      select: { price: true, boughtAt: true, transactionId: true },
    })
    if (!wish) throw new Error('Wish not found')
    await tx.wishItem.update({
      where: { id: input.id },
      data: {
        title: input.title,
        description: input.description || null,
        merchant: input.merchant || null,
        ...(input.warrantyMonths !== null &&
          wish.boughtAt && {
            warrantyUntil: input.warrantyMonths
              ? parseDay(
                  addMonths(formatDay(wish.boughtAt), input.warrantyMonths),
                )
              : null,
          }),
      },
    })
    return (
      wish.transactionId !== null &&
      (await linkStore(tx, userId, wish.transactionId, {
        cnpj: input.cnpj,
        merchant: input.merchant,
        items: purchaseItems(input.title, wish.price, [], 0),
      }))
    )
  })
  if (linked) await requestPriceSync(userId)
}

/**
 * Guarda a nota lida de um produto comprado antes. `priced` diz se deu para
 * ligar o preço à empresa: precisa do CNPJ e do gasto lançado.
 */
export async function ApplyInvoice(form: ApplyInvoiceInput) {
  const input = ApplyInvoiceSchema.parse(form)
  const userId = await requireUserId()
  if (!isReceiptPhoto(input.url)) throw new Error('Invalid photo')
  const cnpj = isValidCnpj(input.cnpj) ? input.cnpj : ''
  const priced = await prisma.$transaction(async (tx) => {
    const wish = await tx.wishItem.findFirst({
      where: { id: input.id, userId, status: 'bought' },
      include: { proofs: { select: { url: true } } },
    })
    if (!wish) throw new Error('Wish not found')
    if (
      wish.proofs.length < MAX_PROOFS &&
      !wish.proofs.some(({ url }) => url === input.url)
    )
      await tx.wishProof.create({
        data: { wishId: wish.id, kind: 'invoice', url: input.url },
      })
    if (!wish.merchant && input.merchant)
      await tx.wishItem.update({
        where: { id: wish.id },
        data: { merchant: input.merchant },
      })
    if (!wish.transactionId) return false
    await tx.transaction.updateMany({
      where: { id: wish.transactionId, userId, receiptUrl: null },
      data: { receiptUrl: input.url },
    })
    return (
      Boolean(cnpj) &&
      linkStore(tx, userId, wish.transactionId, {
        cnpj,
        merchant: input.merchant || wish.merchant || '',
        items: input.items.length
          ? input.items
          : purchaseItems(wish.title, wish.price, [], 0),
      })
    )
  })
  if (priced) await requestPriceSync(userId)
  return { priced }
}

/** Troca a foto do produto comprado. */
export async function SetPurchasePhoto(form: FormData) {
  const id = WishIdSchema.parse(form.get('id'))
  const photo = form.get('photo')
  const userId = await requireUserId()
  if (
    !(photo instanceof File) ||
    !photo.size ||
    photo.size > MAX_UPLOAD_BYTES ||
    !chatPhotoTypes.has(photo.type)
  )
    throw new Error('Invalid photo')
  const where = { id, userId, status: 'bought' }
  if (!(await prisma.wishItem.count({ where })))
    throw new Error('Wish not found')
  const imageUrl = await storeChatPhoto(photo)
  await prisma.wishItem.updateMany({ where, data: { imageUrl } })
}
