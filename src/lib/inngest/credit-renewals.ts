import { entitlement } from '@/lib/billing-access'
import { inngest } from '@/lib/inngest/client'
import { prisma } from '@/lib/prisma'

export const renewMonthlyCredits = inngest.createFunction(
  {
    id: 'renew-monthly-plan-credits',
    triggers: { cron: 'TZ=America/Fortaleza 15 0 * * *' },
    concurrency: { limit: 1 },
  },
  async ({ event, step }) => {
    const now = new Date(event.ts ?? Date.now())
    let cursor: string | null = null
    let page = 0
    do {
      const after: string | null = cursor
      cursor = await step.run('monthly-renewals-page-' + page++, async (): Promise<string | null> => {
        const accounts = await prisma.billingAccount.findMany({
          where: {
            subscriptionStatus: 'active',
            paidThrough: { gt: now },
            ...(after ? { userId: { gt: after } } : {}),
          },
          orderBy: { userId: 'asc' },
          take: 100,
        })
        const windows = accounts.flatMap((account) => {
          const access = entitlement(account, now)
          if (!access || access.plan === 'TRIAL') return []
          return [{ userId: account.userId, scope: access.scope, startsAt: access.start }]
        })
        if (windows.length) await prisma.creditWindow.createMany({ data: windows, skipDuplicates: true })
        return accounts.length === 100 ? accounts[99].userId : null
      })
    } while (cursor)
  },
)
