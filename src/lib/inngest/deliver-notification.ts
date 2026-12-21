import { inngest } from '@/lib/inngest/client'
import { prisma } from '@/lib/prisma'
import { NOTIFICATION_CREATED_EVENT } from '@/lib/notifications'
import { channelsFor, deliverChannel } from '@/lib/notifications/channels'

export const deliverNotificationFn = inngest.createFunction(
  {
    id: 'deliver-notification',
    // o mesmo aviso nunca é processado duas vezes em paralelo
    idempotency: 'event.data.notificationId',
    retries: 3,
    triggers: { event: NOTIFICATION_CREATED_EVENT },
  },
  async ({ event, step }) => {
    const notificationId = String(event.data.notificationId)
    const channels = await step.run('channels', async () => {
      const notification = await prisma.notification.findUnique({
        where: { id: notificationId },
        select: { userId: true, deletedAt: true },
      })
      if (!notification || notification.deletedAt) return []
      return channelsFor(notification.userId)
    })

    // um passo por canal: uma falha no SMS não reenvia o e-mail já entregue
    const results: Record<string, string> = {}
    for (const channel of channels) {
      results[channel] = await step.run(`deliver-${channel}`, () =>
        deliverChannel(notificationId, channel),
      )
    }
    return results
  },
)
