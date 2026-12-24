import { toLocale } from '@/i18n/config'
import { regionTranslator, savedRegion } from '@/i18n/region'
import { nextRenewal, periodStart } from '@/lib/assistant/credit-period'
import { currentAccess, entitlement, loadBillingAccount } from '@/lib/billing-access'
import { inngest } from '@/lib/inngest/client'
import { plans } from '@/lib/plan-catalog'
import { PLAN_CONFIG } from '@/lib/plan-limit'
import { prisma } from '@/lib/prisma'

// sobra de tempo para uma execução perdida; a chave única evita repetir o aviso
const NOTICE_WINDOW_MS = 48 * 60 * 60 * 1000

type Renewal = {
  userId: string
  credits: number
  /** Vazio para quem tem o acesso liberado, sem assinatura. */
  plan: string | null
  scope: string
  start: Date
  end: Date
}

async function notifyRenewals(renewals: Renewal[], now: Date) {
  const recent = renewals.filter(
    ({ start }) => now.getTime() - start.getTime() < NOTICE_WINDOW_MS,
  )
  if (!recent.length) return
  const settings = await prisma.userSettings.findMany({
    where: { userId: { in: recent.map(({ userId }) => userId) } },
    select: { userId: true, language: true, country: true },
  })
  await prisma.budgetNotification.createMany({
    skipDuplicates: true,
    data: recent.map(({ userId, credits, plan, scope, start, end }) => {
      const region = savedRegion(
        settings.find((item) => item.userId === userId) ?? {
          language: null,
          country: null,
        },
      )
      const t = regionTranslator(region)
      const date = new Intl.DateTimeFormat(toLocale(region), {
        dateStyle: 'medium',
        timeZone: 'America/Fortaleza',
      }).format(end)
      return {
        userId,
        dedupeKey: `credits-renewed:${userId}:${scope}:${start.toISOString()}`,
        title: t('BudgetNotices.creditsRenewed'),
        message: plan
          ? t('BudgetNotices.creditsRenewedDetail', { credits, plan, date })
          : t('BudgetNotices.creditsRenewedNoPlan', { credits, date }),
      }
    }),
  })
}

/**
 * Abre o mês de créditos de cada assinante e avisa quem renovou. O saldo não
 * depende daqui: ele já volta ao total no instante em que o mês vira. De hora
 * em hora, só de dia, para o aviso não chegar de madrugada.
 */
export const renewMonthlyCredits = inngest.createFunction(
  {
    id: 'renew-monthly-plan-credits',
    triggers: { cron: 'TZ=America/Fortaleza 15 8-21 * * *' },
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
          return [{
            userId: account.userId,
            credits: access.limit,
            plan: plans[access.plan].label,
            scope: access.scope,
            start: access.start,
            end: access.end,
            // o primeiro mês da assinatura não é uma renovação
            renewed: access.start > account.paidStartedAt!,
          }]
        })
        if (windows.length)
          await prisma.creditWindow.createMany({
            data: windows.map(({ userId, scope, start }) => ({ userId, scope, startsAt: start })),
            skipDuplicates: true,
          })
        await notifyRenewals(windows.filter(({ renewed }) => renewed), now)
        return accounts.length === 100 ? accounts[99].userId : null
      })
    } while (cursor)

    // quem tem o acesso liberado, sem assinatura, renova no dia 1º
    const start = periodStart(now)
    if (now.getTime() - start.getTime() >= NOTICE_WINDOW_MS) return
    await step.run('granted-renewals', async () => {
      const granted = await prisma.userUsage.findMany({
        where: {
          aiLimit: { gt: PLAN_CONFIG.USER.aiLimit },
          user: { createdAt: { lt: start } },
        },
        select: { userId: true },
      })
      const renewals: Renewal[] = []
      for (const { userId } of granted) {
        const access = await currentAccess(await loadBillingAccount(userId), now)
        if (access?.plan === 'GRANT')
          renewals.push({
            userId,
            credits: access.limit,
            plan: null,
            scope: access.scope,
            start,
            end: nextRenewal(now),
          })
      }
      await notifyRenewals(renewals, now)
    })
  },
)
