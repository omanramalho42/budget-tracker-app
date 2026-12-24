import { z } from 'zod'
import { inngest } from '@/lib/inngest/client'
import { prisma } from '@/lib/prisma'
import { recordBudgetNotifications } from '@/lib/notifications'
import { getVapidConfig } from '@/lib/push-config'
import {
  channels,
  deliverBudgetChannel,
  smsSender,
  whatsappSender,
} from '@/lib/budget-delivery'
import { isMailConfigured } from '@/lib/nodemailer'

export const scanBudgets = inngest.createFunction(
  {
    id: 'scan-budget-notifications',
    triggers: { cron: '*/5 * * * *' },
    concurrency: { limit: 1 },
  },
  async ({ event, step }) => {
    const now = new Date(event.ts ?? Date.now())
    let cursor: string | undefined
    let page = 0
    do {
      cursor =
        (await step.run(`scan-budget-page-${page++}`, async () => {
          const users = await prisma.user.findMany({
            where: {
              ...(cursor ? { id: { gt: cursor } } : {}),
              financialAssistants: {
                some: { enabled: true, kind: 'CATEGORY_BUDGET' },
              },
            },
            select: { id: true },
            orderBy: { id: 'asc' },
            take: 50,
          })
          for (const user of users)
            await recordBudgetNotifications(user.id, now)
          return users.length === 50 ? users[49].id : null
        })) ?? undefined
    } while (cursor)
  },
)

export const deliverBudgetPush = inngest.createFunction(
  {
    id: 'deliver-budget-push',
    name: 'Entregar avisos de orçamento',
    triggers: [
      { cron: '*/5 * * * *' },
      { event: 'app/budget.notification.created' },
    ],
    concurrency: { limit: 1 },
  },
  async ({ event, step }) => {
    const available = {
      push: Boolean(getVapidConfig()),
      email: isMailConfigured,
      sms: Boolean(smsSender()),
      whatsapp: Boolean(await whatsappSender('en')),
    }
    const configured = channels.filter((channel) => available[channel])
    if (!configured.length) return

    const requested =
      event.name === 'app/budget.notification.created'
        ? z.string().uuid().parse(event.data.notificationId)
        : undefined
    const notices = await step.run('find-pending-budget-notices', () =>
      prisma.budgetNotification.findMany({
        where: {
          ...(requested ? { id: requested } : {}),
          dismissedAt: null,
          createdAt: { gte: new Date(Date.now() - 86_400_000) },
          OR: [
            ...(available.push ? [{ pushProcessedAt: null }] : []),
            ...(available.email ? [{ emailProcessedAt: null }] : []),
            ...(available.sms ? [{ smsProcessedAt: null }] : []),
            ...(available.whatsapp ? [{ whatsappProcessedAt: null }] : []),
          ],
        },
        select: { id: true },
        orderBy: { createdAt: 'asc' },
        take: 50,
      }),
    )
    await Promise.all(
      notices.flatMap(({ id }) =>
        configured.map((channel) =>
          step.run(`budget-${id}-${channel}`, () =>
            deliverBudgetChannel(id, channel),
          ),
        ),
      ),
    )
  },
)
