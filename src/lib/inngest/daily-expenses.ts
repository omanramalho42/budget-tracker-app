import { toLocale } from '@/i18n/config'
import { regionTranslator, savedRegion } from '@/i18n/region'
import { inngest } from '@/lib/inngest/client'
import type { NoticeData } from '@/lib/notices'
import { prisma } from '@/lib/prisma'

const dayMs = 86_400_000

export const summarizeDailyExpenses = inngest.createFunction(
  {
    id: 'summarize-daily-expenses',
    triggers: { cron: 'TZ=America/Fortaleza 0 8 * * *' },
    concurrency: { limit: 1 },
  },
  async ({ event, step }) => {
    const scheduledAt = new Date(event.ts ?? Date.now())
    const today = new Intl.DateTimeFormat('sv-SE', {
      timeZone: 'America/Fortaleza',
      dateStyle: 'short',
    }).format(scheduledAt)
    const end = new Date(today + 'T00:00:00-03:00')
    const start = new Date(end.getTime() - dayMs)
    const day = start.toISOString().slice(0, 10)
    let cursor: string | null = null
    let page = 0

    do {
      const after: string | null = cursor
      cursor = await step.run('daily-expenses-page-' + page++, async (): Promise<string | null> => {
        const recipients = await prisma.budgetNotificationPreference.findMany({
          where: { dailyExpensesEnabled: true, ...(after ? { userId: { gt: after } } : {}) },
          orderBy: { userId: 'asc' },
          take: 50,
          select: {
            userId: true,
            user: { select: { settings: { select: { currency: true, language: true, country: true } } } },
          },
        })
        if (!recipients.length) return null

        const totals = await prisma.transaction.groupBy({
          by: ['userId', 'accountId'],
          where: {
            userId: { in: recipients.map(({ userId }) => userId) },
            type: 'expanse',
            isActive: true,
            // Imports and receipt readers can store a date-only value as
            // midnight UTC. Preserve those calendar dates at both boundaries.
            OR: [
              { date: new Date(day + 'T00:00:00Z') },
              { date: { gte: start, lt: end, not: new Date(today + 'T00:00:00Z') } },
            ],
          },
          _sum: { amount: true },
          _count: { _all: true },
        })
        const accountIds = Array.from(new Set(totals.flatMap(({ accountId }) => accountId ? [accountId] : [])))
        const accounts = await prisma.bankAccount.findMany({
          where: { id: { in: accountIds } },
          select: { id: true, currency: true },
        })
        const currencies = new Map(accounts.map(({ id, currency }) => [id, currency]))
        await prisma.budgetNotification.createMany({
          skipDuplicates: true,
          data: recipients.map(({ userId, user }) => {
            const amounts = new Map<string, number>()
            let count = 0
            for (const total of totals.filter((item) => item.userId === userId)) {
              const currency = currencies.get(total.accountId ?? '') || user.settings?.currency || 'BRL'
              amounts.set(currency, (amounts.get(currency) ?? 0) + (total._sum.amount ?? 0))
              count += total._count._all
            }
            const region = savedRegion(user.settings ?? { language: null, country: null })
            const locale = toLocale(region)
            const t = regionTranslator(region)
            const date = new Intl.DateTimeFormat(locale, { dateStyle: 'short', timeZone: 'America/Fortaleza' }).format(start)
            const data: NoticeData = {
              type: 'summary',
              day,
              count,
              totals: amounts.size
                ? Array.from(amounts, ([currency, amount]) => ({ currency, amount }))
                : [{ currency: user.settings?.currency || 'BRL', amount: 0 }],
            }
            const formatted = Array.from(amounts.entries()).map(([currency, amount]) =>
              new Intl.NumberFormat(locale, { style: 'currency', currency }).format(amount),
            )
            return {
              userId,
              dedupeKey: 'daily-expenses:' + userId + ':' + day,
              title: t('BudgetNotices.dailySummary'),
              message: count
                ? t('BudgetNotices.dailySummaryDetail', { date, count, total: formatted.join(' + ') })
                : t('BudgetNotices.dailySummaryEmpty', { date }),
              data,
            }
          }),
        })
        return recipients.length === 50 ? recipients[49].userId : null
      })
    } while (cursor)
  },
)
