'use server'

import { redirect } from 'next/navigation'
import { currentUser } from '@clerk/nextjs/server'
import { z } from 'zod'

import { prisma } from '@/lib/prisma'

const transactionIds = z.array(z.string().uuid()).min(1)

export async function DeleteTransactions(ids: string[]) {
  const selectedIds = Array.from(new Set(transactionIds.parse(ids)))
  const user = await currentUser()
  if (!user) redirect('/sign-in')

  const userDb = await prisma.user.findUnique({
    where: { clerkUserId: user.id },
    select: { id: true },
  })
  if (!userDb) throw new Error('Usuário não encontrado')

  const userId = userDb.id
  const where = { id: { in: selectedIds }, userId }

  return prisma.$transaction(
    async (tx) => {
      const transactions = await tx.transaction.findMany({
        where,
        select: { date: true, amount: true, type: true },
      })
      if (transactions.length !== selectedIds.length) {
        throw new Error('A seleção contém transações indisponíveis')
      }

      const removed = await tx.transaction.deleteMany({ where })
      if (removed.count !== selectedIds.length) {
        throw new Error(
          'As transações foram alteradas. Atualize o histórico e tente novamente.',
        )
      }

      const daily = new Map<
        string,
        {
          day: number
          month: number
          year: number
          expanse: number
          income: number
        }
      >()
      const monthly = new Map<
        string,
        { month: number; year: number; expanse: number; income: number }
      >()
      for (const { date, amount, type } of transactions) {
        const day = date.getUTCDate()
        const month = date.getUTCMonth()
        const year = date.getUTCFullYear()
        const dayKey = `${year}-${month}-${day}`
        const monthKey = `${year}-${month}`
        const dayTotal = daily.get(dayKey) ?? {
          day,
          month,
          year,
          expanse: 0,
          income: 0,
        }
        const monthTotal = monthly.get(monthKey) ?? {
          month,
          year,
          expanse: 0,
          income: 0,
        }
        if (type === 'expanse' || type === 'income') {
          dayTotal[type] += amount
          monthTotal[type] += amount
        }
        daily.set(dayKey, dayTotal)
        monthly.set(monthKey, monthTotal)
      }

      // Atualize os períodos na mesma ordem mesmo quando duas seleções se sobrepõem.
      for (const key of Array.from(daily.keys()).sort()) {
        const { day, month, year, expanse, income } = daily.get(key)!
        await tx.monthHistory.upsert({
          where: { day_month_year_userId: { userId, day, month, year } },
          create: {
            userId,
            day,
            month,
            year,
            expanse: -expanse,
            income: -income,
          },
          update: {
            expanse: { decrement: expanse },
            income: { decrement: income },
          },
        })
      }
      for (const key of Array.from(monthly.keys()).sort()) {
        const { month, year, expanse, income } = monthly.get(key)!
        await tx.yearHistory.upsert({
          where: { month_year_userId: { userId, month, year } },
          create: { userId, month, year, expanse: -expanse, income: -income },
          update: {
            expanse: { decrement: expanse },
            income: { decrement: income },
          },
        })
      }
      return removed.count
    },
    { timeout: 30_000 },
  )
}
