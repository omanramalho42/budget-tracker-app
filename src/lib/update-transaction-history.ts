import type { Prisma, Transaction } from '@prisma/client'

export async function updateTransactionHistory(
  tx: Prisma.TransactionClient,
  userId: string,
  transactions: Pick<Transaction, 'date' | 'amount' | 'type'>[],
  direction: 1 | -1,
) {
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
      dayTotal[type] += amount * direction
      monthTotal[type] += amount * direction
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
        expanse,
        income,
      },
      update: {
        expanse: { increment: expanse },
        income: { increment: income },
      },
    })
  }
  for (const key of Array.from(monthly.keys()).sort()) {
    const { month, year, expanse, income } = monthly.get(key)!
    await tx.yearHistory.upsert({
      where: { month_year_userId: { userId, month, year } },
      create: { userId, month, year, expanse, income },
      update: {
        expanse: { increment: expanse },
        income: { increment: income },
      },
    })
  }
}
