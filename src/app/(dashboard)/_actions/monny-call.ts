'use server'

import { auth } from '@clerk/nextjs/server'
import { z } from 'zod'

import { sessionUserId } from '@/lib/assistant/session'
import { billingOverview } from '@/lib/billing-access'
import { verifiedNotificationContact } from '@/lib/budget-delivery'
import { notifyBudgetAfterExpense } from '@/lib/budget-after-write'
import { inngest } from '@/lib/inngest/client'
import { MONNY_CALL_EVENT } from '@/lib/inngest/monny-call'
import { canCall } from '@/lib/phone-call'
import { featureCredits } from '@/lib/plan-catalog'
import { prisma } from '@/lib/prisma'
import { callAccess, callsOpen } from '@/lib/reminder-call'
import { recordPayment } from '@/lib/pay-reminder'
import { formatDay } from '@/lib/reminders'
import { markWishBought } from '@/lib/services/wish-list'
import { uncategorized } from '@/lib/uncategorized'
import { updateTransactionHistory } from '@/lib/update-transaction-history'

/** Uma ligação aberta há mais que isso caiu sem avisar: não trava as próximas. */
const OPEN_MS = 6 * 60_000
/** Com as novas tentativas, a leitura da conversa não passa disso. */
const READING_MS = 15 * 60_000

async function caller() {
  const [{ userId: clerkId }, userId] = await Promise.all([
    auth(),
    sessionUserId(),
  ])
  if (!clerkId || !userId) throw new Error('User not found')
  const { email, phone } = await verifiedNotificationContact(clerkId)
  const access = await callAccess(userId, email)
  return {
    userId,
    access,
    available: callsOpen(access),
    phone: canCall(phone) ? phone : null,
  }
}

const lastTalk = (userId: string) =>
  prisma.reminderCall.findFirst({
    where: { userId, kind: { in: ['talk', 'night'] } },
    orderBy: { createdAt: 'desc' },
  })

type Talk = Awaited<ReturnType<typeof lastTalk>>

const within = (call: NonNullable<Talk>, limitMs: number) =>
  Date.now() - call.createdAt.getTime() < limitMs

const isOpen = (call: Talk) =>
  Boolean(call && !call.endedAt && within(call, OPEN_MS))

/** Se o botão pode ser usado, e por quê não. */
export async function GetMonnyCallSetup() {
  const { access, available, phone } = await caller()
  return {
    available,
    access,
    phone,
    credits: access === 'admin' ? null : featureCredits.dayCall,
  }
}

/** A última ligação e o que ela deixou para confirmar. */
export async function GetMonnyCall() {
  const userId = await sessionUserId()
  if (!userId) throw new Error('User not found')
  // a ligação primeiro: os lançamentos dela já existem quando a leitura termina
  const call = await lastTalk(userId)
  const [entries, settings] = await Promise.all([
    prisma.callEntry.findMany({
      where: { userId },
      orderBy: [{ createdAt: 'asc' }, { position: 'asc' }],
      include: { category: { select: { name: true, icon: true } } },
    }),
    prisma.userSettings.findUnique({
      where: { userId },
      select: { currency: true },
    }),
  ])
  return {
    call: call && {
      id: call.id,
      state: isOpen(call)
        ? ('open' as const)
        : call.transcript && within(call, READING_MS)
          ? ('reading' as const)
          : ('done' as const),
      status: call.status,
      error: call.error,
    },
    currency: settings?.currency || 'BRL',
    entries: entries.map((entry) => ({
      id: entry.id,
      type: entry.type,
      amount: entry.amount,
      description: entry.description,
      date: formatDay(entry.date),
      category: entry.category,
      settles: entry.reminderId !== null,
    })),
  }
}
export type MonnyCallState = Awaited<ReturnType<typeof GetMonnyCall>>

/** Pede a ligação para o telefone já confirmado da própria pessoa. */
export async function RequestMonnyCall(): Promise<
  'requested' | 'open' | 'credits' | 'unavailable'
> {
  const { userId, access, available, phone } = await caller()
  if (!access || !available || !phone) return 'unavailable'
  if (isOpen(await lastTalk(userId))) return 'open'
  if (
    access !== 'admin' &&
    (await billingOverview(userId)).remaining < featureCredits.dayCall
  )
    return 'credits'
  // um toque repetido no mesmo minuto cai na mesma ligação
  const minute = new Date().toISOString().slice(0, 16)
  await inngest.send({
    name: MONNY_CALL_EVENT,
    data: { userId, dedupeKey: `talk:${userId}:${minute}` },
  })
  return 'requested'
}

const idsSchema = z.array(z.string().uuid()).min(1).max(200)

/** Transforma o que foi contado em lançamentos. */
export async function ConfirmCallEntries(input: {
  ids: string[]
  accountId: string | null
}) {
  const { ids, accountId } = z
    .object({ ids: idsSchema, accountId: z.string().nullable() })
    .parse(input)
  const userId = await sessionUserId()
  if (!userId) throw new Error('User not found')
  if (
    accountId &&
    !(await prisma.bankAccount.findFirst({
      where: { id: accountId, userId },
      select: { id: true },
    }))
  )
    throw new Error('Account not found')

  const spent = await prisma.$transaction(async (tx) => {
    const where = { id: { in: ids }, userId }
    const entries = await tx.callEntry.findMany({
      where,
      include: { category: true },
      orderBy: { position: 'asc' },
    })
    // dois toques seguidos não lançam duas vezes: só um apaga as linhas
    const { count } = await tx.callEntry.deleteMany({ where })
    if (!count || count !== entries.length) throw new Error('Entries changed')
    const created = []
    let paidBill = false
    for (const entry of entries) {
      if (entry.reminderId && entry.reminderDue) {
        // nulo: ela já marcou como pago por outro caminho, e lançar duplicaria
        const paid = await recordPayment(tx, userId, {
          id: entry.reminderId,
          amount: entry.amount,
          date: formatDay(entry.date),
          accountId,
          seen: { dueDate: formatDay(entry.reminderDue) },
        })
        if (paid === 'expanse') paidBill = true
        continue
      }
      const type = entry.type === 'income' ? 'income' : 'expanse'
      const category = entry.category ?? (await uncategorized(userId, type, tx))
      const transaction = await tx.transaction.create({
          data: {
            userId,
            type,
            amount: entry.amount,
            date: entry.date,
            description: entry.description,
            categoryId: category.id,
            categoryIcon: category.icon,
            accountId,
            sourceApp: 'monny-call',
          },
        })
      created.push(transaction)
      if (entry.wishId)
        await markWishBought(
          tx,
          userId,
          { id: entry.wishId },
          { transactionId: transaction.id, date: entry.date },
        )
    }
    await updateTransactionHistory(tx, userId, created, 1)
    return paidBill || created.some(({ type }) => type === 'expanse')
  })
  if (spent) await notifyBudgetAfterExpense(userId)
}

export async function DiscardCallEntries(input: string[]) {
  const ids = idsSchema.parse(input)
  const userId = await sessionUserId()
  if (!userId) throw new Error('User not found')
  await prisma.callEntry.deleteMany({ where: { id: { in: ids }, userId } })
}
