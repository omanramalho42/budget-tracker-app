import 'server-only'
import { inngest } from '@/lib/inngest/client'
import { recordBudgetActivation, recordBudgetNotifications } from '@/lib/notifications'
import { channels, deliverBudgetChannel } from '@/lib/budget-delivery'

export async function notifyBudgetAfterExpense(
  userId: string,
  { enqueueOnly = false, activation }: {
    enqueueOnly?: boolean
    activation?: Parameters<typeof recordBudgetActivation>[1]
  } = {},
) {
  try {
    const records = await recordBudgetNotifications(userId, new Date())
    if (activation) records.push(...await recordBudgetActivation(userId, activation))
    if (!records.length) return
    if (process.env.INNGEST_EVENT_KEY || process.env.INNGEST_DEV) {
      await inngest.send(
        records.map(({ id }) => ({
          id: `budget-notice-${id}`,
          name: 'app/budget.notification.created',
          data: { notificationId: id },
        })),
      )
    } else if (!enqueueOnly && process.env.NODE_ENV === 'development') {
      const results = await Promise.allSettled(
        records.flatMap(({ id }) =>
          channels.map((channel) => deliverBudgetChannel(id, channel)),
        ),
      )
      if (results.some((result) => result.status === 'rejected')) {
        console.error('Um canal de orçamento falhou no envio local.')
      }
    }
  } catch {
    console.error(
      'Não foi possível verificar ou enfileirar o alerta de orçamento após o lançamento.',
    )
  }
}
