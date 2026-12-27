import 'server-only'

import { toLocale } from '@/i18n/config'
import { savedRegion } from '@/i18n/region'
import { getNotificationUserId } from '@/lib/notifications'
import { prisma } from '@/lib/prisma'

const DAY_MS = 86_400_000

export async function previousDaySummary() {
  const userId = await getNotificationUserId()
  if (!userId) return null
  const today = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'America/Fortaleza',
    dateStyle: 'short',
  }).format(new Date())
  const end = new Date(`${today}T00:00:00-03:00`)
  const start = new Date(end.getTime() - DAY_MS)
  const day = start.toISOString().slice(0, 10)
  const [settings, rows] = await Promise.all([
    prisma.userSettings.findUnique({
      where: { userId },
      select: { currency: true, language: true, country: true },
    }),
    prisma.transaction.groupBy({
      by: ['accountId', 'type'],
      where: {
        userId,
        isActive: true,
        type: { in: ['income', 'expanse'] },
        OR: [
          { date: new Date(`${day}T00:00:00Z`) },
          {
            date: { gte: start, lt: end, not: new Date(`${today}T00:00:00Z`) },
          },
        ],
      },
      _sum: { amount: true },
      _count: { _all: true },
    }),
  ])
  const accountIds = rows.flatMap(({ accountId }) =>
    accountId ? [accountId] : [],
  )
  const accounts = await prisma.bankAccount.findMany({
    where: { id: { in: accountIds } },
    select: { id: true, currency: true },
  })
  const accountCurrencies = new Map(
    accounts.map((account) => [account.id, account.currency]),
  )
  const locale = toLocale(
    savedRegion(settings ?? { language: null, country: null }),
  )
  const amounts = {
    income: new Map<string, number>(),
    expanse: new Map<string, number>(),
  }
  let count = 0
  for (const row of rows) {
    const currency =
      accountCurrencies.get(row.accountId ?? '') || settings?.currency || 'BRL'
    const type = row.type === 'income' ? 'income' : 'expanse'
    amounts[type].set(
      currency,
      (amounts[type].get(currency) ?? 0) + (row._sum.amount ?? 0),
    )
    count += row._count._all
  }
  const format = (values: Map<string, number>) =>
    Array.from(values, ([currency, amount]) => {
      try {
        return new Intl.NumberFormat(locale, {
          style: 'currency',
          currency,
        }).format(amount)
      } catch {
        return `${amount.toFixed(2)} ${currency}`
      }
    })
  return {
    userId,
    day,
    locale,
    count,
    income: format(amounts.income),
    expenses: format(amounts.expanse),
  }
}
