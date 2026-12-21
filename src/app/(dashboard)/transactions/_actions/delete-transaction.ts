'use server'

import { redirect } from 'next/navigation'
import { currentUser } from '@clerk/nextjs/server'
import { z } from 'zod'

import { updateTransactionHistory } from '@/lib/update-transaction-history'
import { prisma } from '@/lib/prisma'
import { checkBudgetsAfterWrite } from '@/lib/budgets'

const transactionIds = z.array(z.string().uuid()).min(1)

export async function DeleteTransactions(ids: string[]) {
  const selectedIds = Array.from(new Set(transactionIds.parse(ids)))
  const userId = await getTransactionUserId()
  const where = { id: { in: selectedIds }, userId }

  return prisma.$transaction(
    async (tx) => {
      const transactions = await tx.transaction.findMany({ where })
      if (transactions.length !== selectedIds.length) {
        throw new Error('A seleção contém transações indisponíveis')
      }

      const removed = await tx.transaction.deleteMany({ where })
      if (removed.count !== selectedIds.length) {
        throw new Error(
          'As transações foram alteradas. Atualize o histórico e tente novamente.',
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
}

export async function SetTransactionStatus(id: string, active: boolean) {
  const userId = await getTransactionUserId()
  const where = { id: z.string().uuid().parse(id), userId }
  const isActive = z.boolean().parse(active)

  const row = await prisma.$transaction(
    async (tx) => {
      const row = await tx.transaction.findFirst({ where })
      if (!row) throw new Error('Transação indisponível')
      if (row.isActive === isActive) return null

      await tx.transaction.update({ where, data: { isActive } })
      await updateTransactionHistory(tx, userId, [row], isActive ? 1 : -1)
      return row
    },
    { isolationLevel: 'Serializable' },
  )

  // reativar um gasto pode levar a categoria ao teto
  if (row && isActive && row.type === 'expanse') {
    await checkBudgetsAfterWrite(userId, [row.categoryId])
  }
}

async function getTransactionUserId() {
  const user = await currentUser()
  if (!user) redirect('/sign-in')

  const userDb = await prisma.user.findUnique({
    where: { clerkUserId: user.id },
    select: { id: true },
  })
  if (!userDb) throw new Error('Usuário não encontrado')

  return userDb.id
}
