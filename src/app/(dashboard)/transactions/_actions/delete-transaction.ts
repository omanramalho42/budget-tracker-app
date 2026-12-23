'use server'

import { getTranslations } from 'next-intl/server'
import { redirect } from 'next/navigation'
import { currentUser } from '@clerk/nextjs/server'
import { z } from 'zod'

import { updateTransactionHistory } from '@/lib/update-transaction-history'
import { prisma } from '@/lib/prisma'
import { notifyBudgetAfterExpense } from '@/lib/budget-after-write'
import { requestPriceSync } from '@/lib/shared-prices'

const transactionIds = z.array(z.string().uuid()).min(1)

export async function DeleteTransactions(ids: string[]) {
  const t = await getTranslations('DeleteTransactionErrors')
  const selectedIds = Array.from(new Set(transactionIds.parse(ids)))
  const userId = await getTransactionUserId()
  const where = { id: { in: selectedIds }, userId }

  const count = await prisma.$transaction(
    async (tx) => {
      const transactions = await tx.transaction.findMany({ where })
      if (transactions.length !== selectedIds.length) {
        throw new Error(t('theSelectionContainsUnavailableTransactions'))
      }

      const removed = await tx.transaction.deleteMany({ where })
      if (removed.count !== selectedIds.length) {
        throw new Error(
          t('theTransactionsHaveChangedRefreshThe'),
        )
      }

      await updateTransactionHistory(
        tx,
        userId,
        transactions.filter((row) => row.isActive),
        -1,
      )
      return removed.count
    },
    { timeout: 30_000, isolationLevel: 'Serializable' },
  )
  await requestPriceSync(userId)
  return count
}

export async function SetTransactionStatus(id: string, active: boolean) {
  const t = await getTranslations('DeleteTransactionErrors')
  const userId = await getTransactionUserId()
  const where = { id: z.string().uuid().parse(id), userId }
  const isActive = z.boolean().parse(active)

  const changed = await prisma.$transaction(
    async (tx) => {
      const row = await tx.transaction.findFirst({ where })
      if (!row) throw new Error(t('transactionUnavailable'))
      if (row.isActive === isActive) return null

      await tx.transaction.update({ where, data: { isActive } })
      await updateTransactionHistory(tx, userId, [row], isActive ? 1 : -1)
      return row
    },
    { isolationLevel: 'Serializable' },
  )
  if (changed?.type === 'expanse' && isActive) await notifyBudgetAfterExpense(userId)
  if (changed?.type === 'expanse') await requestPriceSync(userId)
}

async function getTransactionUserId() {
  const t = await getTranslations('DeleteTransactionErrors')
  const user = await currentUser()
  if (!user) redirect('/sign-in')

  const userDb = await prisma.user.findUnique({
    where: { clerkUserId: user.id },
    select: { id: true },
  })
  if (!userDb) throw new Error(t('userNotFound'))

  return userDb.id
}
