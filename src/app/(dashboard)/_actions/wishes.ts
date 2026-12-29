'use server'

import { redirect } from 'next/navigation'
import { z } from 'zod'

import { chatPhotoTypes, storeChatPhoto } from '@/lib/assistant/chat-photo'
import { sessionUserId } from '@/lib/assistant/session'
import { notifyBudgetAfterExpense } from '@/lib/budget-after-write'
import { isValidCnpj } from '@/lib/cnpj'
import { MAX_UPLOAD_BYTES } from '@/lib/compress-image'
import { prisma } from '@/lib/prisma'
import { isReceiptPhoto } from '@/lib/receipt-photos'
import { formatDay, parseDay } from '@/lib/reminders'
import { summarizeGoal } from '@/lib/savings'
import { dayOrNull, markWishBought } from '@/lib/services/wish-list'
import { uncategorized } from '@/lib/uncategorized'
import { updateTransactionHistory } from '@/lib/update-transaction-history'
import {
  addMonths,
  firstAsk,
  isAsking,
  MAX_PROOFS,
  MAX_WISHES,
  nextAsk,
} from '@/lib/wishes'
import { todayInBrazil } from '@/lib/whatsapp-assistant/understand'
import {
  BuyWishSchema,
  PROOF_KINDS,
  SaveWishSchema,
  WishActionSchema,
  WishIdSchema,
  type BuyWishInput,
  type ProofKind,
  type SaveWishInput,
  type WishActionInput,
} from '@/schema/wish'

async function requireUserId() {
  const userId = await sessionUserId()
  if (!userId) redirect('/sign-in')
  return userId
}

export async function ListWishes() {
  const userId = await requireUserId()
  const wishes = await prisma.wishItem.findMany({
    where: { userId },
    orderBy: [{ boughtAt: 'desc' }, { createdAt: 'desc' }],
    include: {
      goal: { include: { deposits: { select: { amount: true, date: true } } } },
      proofs: { orderBy: { createdAt: 'asc' } },
      transaction: { select: { sourceRefId: true } },
    },
  })
  return wishes.map((wish) => ({
    id: wish.id,
    title: wish.title,
    description: wish.description,
    price: wish.price,
    currency: wish.currency,
    merchant: wish.merchant,
    productUrl: wish.productUrl,
    imageUrl: wish.imageUrl,
    status: wish.status as 'wanted' | 'bought' | 'dropped',
    remind: wish.remind,
    asking: isAsking(wish),
    wantedAt: wish.wantedAt && formatDay(wish.wantedAt),
    boughtAt: wish.boughtAt && formatDay(wish.boughtAt),
    warrantyUntil: wish.warrantyUntil && formatDay(wish.warrantyUntil),
    /** Se o gasto está em Transações e de qual empresa ele é. */
    recorded: wish.transaction !== null,
    cnpj:
      wish.transaction?.sourceRefId && isValidCnpj(wish.transaction.sourceRefId)
        ? wish.transaction.sourceRefId
        : null,
    goal: wish.goal && {
      ...summarizeGoal(wish.goal, wish.goal.deposits),
      target: wish.goal.targetAmount,
    },
    proofs: wish.proofs.flatMap(({ id, kind, url }) =>
      isReceiptPhoto(url) ? [{ id, kind: kind as ProofKind, url }] : [],
    ),
  }))
}
export type Wish = Awaited<ReturnType<typeof ListWishes>>[number]

async function checkRoom(userId: string) {
  if ((await prisma.wishItem.count({ where: { userId } })) >= MAX_WISHES)
    throw new Error('Too many wishes')
}

/** Cria ou muda um desejo escrito pela pessoa. */
export async function SaveWish(form: SaveWishInput) {
  const { id, ...input } = SaveWishSchema.parse(form)
  const userId = await requireUserId()
  const today = todayInBrazil()
  const data = {
    title: input.title,
    price: input.price,
    merchant: input.merchant || null,
    productUrl: input.productUrl || null,
    wantedAt: dayOrNull(input.wantedAt),
    nextAskAt: parseDay(firstAsk(input.wantedAt ?? null, today)),
  }
  if (id) {
    await prisma.wishItem.updateMany({
      where: { id, userId, status: 'wanted' },
      data: { ...data, askedAt: null },
    })
    return
  }
  await checkRoom(userId)
  const settings = await prisma.userSettings.findUnique({
    where: { userId },
    select: { currency: true },
  })
  await prisma.wishItem.create({
    data: { ...data, userId, currency: settings?.currency || 'BRL' },
  })
}

/** Guarda uma oferta encontrada, para decidir depois. Repetir não duplica. */
export async function AddOfferToWishes(offer: string) {
  const offerId = WishIdSchema.parse(offer)
  const userId = await requireUserId()
  const item = await prisma.purchaseBundleItem.findFirst({
    where: { id: offerId, bundle: { userId } },
    include: { bundle: { select: { currency: true, buyAt: true } } },
  })
  if (!item) throw new Error('Offer not found')
  await checkRoom(userId)
  const { currency, buyAt } = item.bundle
  await prisma.wishItem.createMany({
    skipDuplicates: true,
    data: {
      userId,
      offerId,
      title: item.title,
      price: Math.round((item.price + (item.shippingCost ?? 0)) * 100) / 100,
      currency,
      merchant: item.merchant,
      productUrl: item.productUrl,
      imageUrl: item.imageUrl,
      wantedAt: buyAt,
      nextAskAt: parseDay(firstAsk(buyAt && formatDay(buyAt), todayInBrazil())),
    },
  })
  // quem desistiu e guardou de novo volta a querer
  await prisma.wishItem.updateMany({
    where: { offerId, userId, status: 'dropped' },
    data: { status: 'wanted' },
  })
}

/** Resposta à pergunta do Monny, ou uma mudança feita no cartão. */
export async function AnswerWish(form: WishActionInput) {
  const { id, action } = WishActionSchema.parse(form)
  const userId = await requireUserId()
  const nextAskAt = parseDay(nextAsk(todayInBrazil()))
  const [from, data] = {
    keep: ['wanted', { askedAt: null, nextAskAt }],
    mute: ['wanted', { askedAt: null, remind: false }],
    unmute: ['wanted', { remind: true, nextAskAt }],
    drop: ['wanted', { askedAt: null, status: 'dropped' }],
    restore: ['dropped', { status: 'wanted', remind: true, nextAskAt }],
  }[action] as [string, object]
  await prisma.wishItem.updateMany({
    where: { id, userId, status: from },
    data,
  })
}

/** Cria no cofrinho o objetivo que junta o dinheiro deste desejo. */
export async function SaveForWish(input: string, endDay?: string) {
  const id = WishIdSchema.parse(input)
  // meio-dia: em nenhum fuso daqui o prazo cai no dia anterior
  const deadline =
    endDay === undefined
      ? null
      : new Date(`${z.string().date().parse(endDay)}T12:00:00Z`)
  const userId = await requireUserId()
  await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "WishItem" WHERE "id" = ${id} FOR UPDATE`
    const wish = await tx.wishItem.findFirst({
      where: { id, userId, status: 'wanted' },
    })
    if (!wish) throw new Error('Wish not found')
    if (deadline)
      await tx.wishItem.update({
        where: { id },
        data: { wantedAt: parseDay(endDay!) },
      })
    if (wish.goalId) {
      if (deadline)
        await tx.savingsGoal.updateMany({
          where: { id: wish.goalId, userId },
          data: { targetDate: deadline },
        })
      return
    }
    const today = parseDay(todayInBrazil())
    const goal = await tx.savingsGoal.create({
      data: {
        userId,
        name: wish.title.slice(0, 60),
        icon: '🎁',
        targetAmount: wish.price,
        targetDate:
          deadline ??
          (wish.wantedAt && wish.wantedAt > today
            ? new Date(wish.wantedAt.getTime() + 12 * 3_600_000)
            : null),
        currency: wish.currency,
      },
      select: { id: true },
    })
    await tx.wishItem.update({ where: { id }, data: { goalId: goal.id } })
  })
}

/** "Comprei": lança o gasto e conclui o desejo, tudo junto ou nada. */
export async function BuyWish(form: BuyWishInput) {
  const input = BuyWishSchema.parse(form)
  const userId = await requireUserId()
  const today = todayInBrazil()
  if (input.date > today) throw new Error('Future date')
  await prisma.$transaction(async (tx) => {
    // dois toques seguidos não lançam duas vezes
    await tx.$queryRaw`SELECT "id" FROM "WishItem" WHERE "id" = ${input.id} FOR UPDATE`
    const wish = await tx.wishItem.findFirst({
      where: { id: input.id, userId, status: { not: 'bought' } },
    })
    if (!wish) throw new Error('Wish not found')
    if (
      input.accountId &&
      !(await tx.bankAccount.findFirst({
        where: { id: input.accountId, userId, currency: wish.currency },
        select: { id: true },
      }))
    )
      throw new Error('Account not found')
    const category =
      (input.category &&
        (await tx.category.findFirst({
          where: { userId, type: 'expanse', name: input.category },
        }))) ||
      (await uncategorized(userId, 'expanse', tx))
    const date = parseDay(input.date)
    const transaction = await tx.transaction.create({
      data: {
        userId,
        type: 'expanse',
        amount: input.amount,
        description: wish.title,
        date,
        categoryId: category.id,
        categoryIcon: category.icon,
        accountId: input.accountId,
        sourceApp: 'wish',
        sourceRefLabel: wish.merchant,
      },
    })
    await updateTransactionHistory(tx, userId, [transaction], 1)
    await markWishBought(
      tx,
      userId,
      { id: wish.id },
      { transactionId: transaction.id, date },
    )
    await tx.wishItem.update({
      where: { id: wish.id },
      data: {
        price: input.amount,
        warrantyUntil: input.warrantyMonths
          ? parseDay(addMonths(input.date, input.warrantyMonths))
          : null,
      },
    })
  })
  await notifyBudgetAfterExpense(userId)
}

/** Guarda a foto da nota ou do recibo de um produto comprado. */
export async function AddWishProof(form: FormData) {
  const id = WishIdSchema.parse(form.get('id'))
  const kind = z.enum(PROOF_KINDS).parse(form.get('kind'))
  const photo = form.get('photo')
  const userId = await requireUserId()
  if (
    !(photo instanceof File) ||
    !photo.size ||
    photo.size > MAX_UPLOAD_BYTES ||
    !chatPhotoTypes.has(photo.type)
  )
    throw new Error('Invalid photo')
  const wish = await prisma.wishItem.findFirst({
    where: { id, userId, status: 'bought' },
    select: { transactionId: true, _count: { select: { proofs: true } } },
  })
  if (!wish) throw new Error('Wish not found')
  if (wish._count.proofs >= MAX_PROOFS) throw new Error('Too many proofs')
  const url = await storeChatPhoto(photo)
  await prisma.$transaction([
    prisma.wishProof.create({ data: { wishId: id, kind, url } }),
    // no lançamento, o Monny também acha a foto quando pedirem
    ...(wish.transactionId
      ? [
          prisma.transaction.updateMany({
            where: { id: wish.transactionId, userId, receiptUrl: null },
            data: { receiptUrl: url },
          }),
        ]
      : []),
  ])
}

export async function DeleteWishProof(input: string) {
  const id = WishIdSchema.parse(input)
  const userId = await requireUserId()
  const proof = await prisma.wishProof.findFirst({
    where: { id, wish: { userId } },
    select: { url: true },
  })
  if (!proof) return
  await prisma.$transaction([
    prisma.wishProof.delete({ where: { id } }),
    prisma.transaction.updateMany({
      where: { userId, receiptUrl: proof.url },
      data: { receiptUrl: null },
    }),
  ])
}

/** Tira da lista. O lançamento e o objetivo do cofrinho continuam. */
export async function DeleteWish(input: string) {
  const id = WishIdSchema.parse(input)
  await prisma.wishItem.deleteMany({
    where: { id, userId: await requireUserId() },
  })
}
