import 'server-only'
import type { Prisma } from '@prisma/client'

import { prisma } from '@/lib/prisma'
import { formatDay, parseDay } from '@/lib/reminders'
import { ASK_OPEN_MS } from '@/lib/wishes'

type Tx = Prisma.TransactionClient

/**
 * Marca o desejo como comprado e conclui o objetivo dele no cofrinho: o dinheiro
 * guardado foi usado e não deve continuar reservado. Um desejo que já saiu da
 * lista não muda.
 */
export async function markWishBought(
  tx: Tx,
  userId: string,
  where: { id: string } | { offerId: string },
  { transactionId, date }: { transactionId: string; date: Date },
) {
  const wish = await tx.wishItem.findFirst({
    where: { ...where, userId, status: { not: 'bought' } },
    select: { id: true, goalId: true },
  })
  if (!wish) return false
  const { count } = await tx.wishItem.updateMany({
    where: { id: wish.id, status: { not: 'bought' } },
    data: { status: 'bought', boughtAt: date, transactionId, askedAt: null },
  })
  if (!count) return false
  if (wish.goalId)
    await tx.savingsGoal.updateMany({
      where: { id: wish.goalId, userId },
      data: { archived: true },
    })
  return true
}

/** Desejos sobre os quais a ligação deve perguntar, uma vez a cada aviso. */
export async function wishesToAskByPhone(userId: string) {
  const wishes = await prisma.wishItem.findMany({
    where: {
      userId,
      status: 'wanted',
      remind: true,
      askedAt: { gt: new Date(Date.now() - ASK_OPEN_MS) },
    },
    orderBy: { askedAt: 'desc' },
    select: { id: true, title: true, askedAt: true, callAskedAt: true },
  })
  const open = wishes
    .filter(
      ({ askedAt, callAskedAt }) =>
        !callAskedAt || (askedAt && callAskedAt < askedAt),
    )
    .slice(0, 2)
  if (open.length)
    await prisma.wishItem.updateMany({
      where: { id: { in: open.map(({ id }) => id) } },
      data: { callAskedAt: new Date() },
    })
  return open.map(({ title }) => title.slice(0, 80))
}

/** O que o Monny sabe dos desejos e das compras com garantia. */
export async function wishSummary(userId: string) {
  const [wanted, bought] = await Promise.all([
    prisma.wishItem.findMany({
      where: { userId, status: 'wanted' },
      orderBy: { createdAt: 'desc' },
      take: 20,
      include: { goal: { select: { name: true } } },
    }),
    prisma.wishItem.findMany({
      where: { userId, status: 'bought' },
      orderBy: { boughtAt: 'desc' },
      take: 20,
      include: { _count: { select: { proofs: true } } },
    }),
  ])
  return {
    desejos: wanted.map((wish) => ({
      nome: wish.title,
      preco: wish.price,
      moeda: wish.currency,
      loja: wish.merchant,
      querComprarEm: wish.wantedAt && formatDay(wish.wantedAt),
      objetivoNoCofrinho: wish.goal?.name ?? null,
    })),
    comprados: bought.map((wish) => ({
      nome: wish.title,
      descricao: wish.description,
      pago: wish.price,
      moeda: wish.currency,
      loja: wish.merchant,
      compradoEm: wish.boughtAt && formatDay(wish.boughtAt),
      garantiaAte: wish.warrantyUntil && formatDay(wish.warrantyUntil),
      comprovantesGuardados: wish._count.proofs,
    })),
  }
}

export const dayOrNull = (day: string | null | undefined) =>
  day ? parseDay(day) : null
