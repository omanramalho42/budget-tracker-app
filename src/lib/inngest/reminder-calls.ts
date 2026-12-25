import { z } from 'zod'

import { TALK_MS } from '@/lib/call-script'
import { inngest } from '@/lib/inngest/client'
import { prisma } from '@/lib/prisma'
import { callConfig, dialReminder, endReminderCall } from '@/lib/reminder-call'
import { parseDay, REMINDER_TIME_ZONE, todayIn } from '@/lib/reminders'

const PAGE = 50
export const REMINDER_CALL_EVENT = 'app/reminder.call.requested'

const requestSchema = z.object({
  userId: z.string().uuid(),
  dedupeKey: z.string(),
  day: z.string(),
  test: z.boolean(),
})

/**
 * Às 10h, duas horas depois dos avisos, liga para quem autorizou e ainda tem
 * algo vencendo hoje. Uma ligação por pessoa, com tudo junto.
 */
export const callReminders = inngest.createFunction(
  {
    id: 'call-reminders',
    triggers: { cron: `TZ=${REMINDER_TIME_ZONE} 0 10 * * *` },
    concurrency: { limit: 1 },
  },
  async ({ event, step }) => {
    if (!callConfig()) return
    const day = todayIn(REMINDER_TIME_ZONE, new Date(event.ts ?? Date.now()))
    let cursor: string | null = null
    let page = 0
    do {
      const after: string | null = cursor
      const userIds: string[] = await step.run(`find-calls-${page}`, () =>
        usersToCall(day, after),
      )
      if (userIds.length)
        await step.sendEvent(
          `request-calls-${page}`,
          userIds.map((userId) => ({
            name: REMINDER_CALL_EVENT,
            data: { userId, day, dedupeKey: `${userId}:${day}`, test: false },
          })),
        )
      cursor = userIds.length === PAGE ? userIds[PAGE - 1] : null
      page++
    } while (cursor)
  },
)

export async function usersToCall(day: string, after: string | null) {
  const users = await prisma.user.findMany({
    where: {
      ...(after ? { id: { gt: after } } : {}),
      budgetNotificationPreference: { callEnabledAt: { not: null } },
      reminders: {
        some: { settledAt: null, pausedAt: null, dueDate: parseDay(day) },
      },
    },
    orderBy: { id: 'asc' },
    take: PAGE,
    select: { id: true },
  })
  return users.map(({ id }) => id)
}

export const placeReminderCall = inngest.createFunction(
  {
    id: 'place-reminder-call',
    triggers: { event: REMINDER_CALL_EVENT },
    // o tronco da Twilio começa com uma ligação nova por segundo
    throttle: { limit: 1, period: '1s' },
    concurrency: { limit: 5 },
    checkpointing: false,
  },
  async ({ event, step }) => {
    const request = requestSchema.parse(event.data)
    const open = await step.run('dial', async () => {
      // uma fila atrasada não pode ligar à noite nem no dia seguinte
      if (!request.test && !withinCallHours(request.day)) return null
      return (await dialReminder(request))?.id ?? null
    })
    if (!open) return
    await step.sleep('talk', TALK_MS / 2)
    await step.run('hang-up', () => endReminderCall(open))
  },
)

export function withinCallHours(day: string, now = new Date()) {
  const hour = Number(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: REMINDER_TIME_ZONE,
      hour: '2-digit',
    }).format(now),
  )
  return day === todayIn(REMINDER_TIME_ZONE, now) && hour >= 9 && hour < 18
}
