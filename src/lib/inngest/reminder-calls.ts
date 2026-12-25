import { z } from 'zod'

import { GOODBYE_MS, TALK_MS, WATCH_MS } from '@/lib/call-script'
import { inngest } from '@/lib/inngest/client'
import { prisma } from '@/lib/prisma'
import { callConfig, wrapUpCall } from '@/lib/phone-call'
import { dialCall, finishDial, type ScheduledCall } from '@/lib/reminder-call'
import {
  hourIn,
  parseDay,
  REMINDER_TIME_ZONE,
  todayIn,
} from '@/lib/reminders'

const PAGE = 50
export const REMINDER_CALL_EVENT = 'app/reminder.call.requested'

const requestSchema = z.object({
  userId: z.string().uuid(),
  kind: z.enum(['reminder', 'night']).default('reminder'),
  dedupeKey: z.string(),
  day: z.string(),
  test: z.boolean(),
})

/** Quando cada ligação pode sair: uma fila atrasada não liga fora disso. */
const HOURS: Record<ScheduledCall, { from: number; until: number }> = {
  reminder: { from: 9, until: 18 },
  night: { from: 20, until: 21 },
}

/** Quem recebe hoje, em páginas. */
const RECIPIENTS = {
  reminder: (day: string) => ({
    budgetNotificationPreference: { callEnabledAt: { not: null } },
    reminders: {
      some: { settledAt: null, pausedAt: null, dueDate: parseDay(day) },
    },
  }),
  night: (day: string) => ({
    budgetNotificationPreference: {
      nightCallDays: { has: parseDay(day).getUTCDay() },
    },
  }),
}

const requestCalls = (kind: ScheduledCall, id: string, hour: number) =>
  inngest.createFunction(
    {
      id,
      triggers: { cron: `TZ=${REMINDER_TIME_ZONE} 0 ${hour} * * *` },
      concurrency: { limit: 1 },
    },
    async ({ event, step }) => {
      if (!callConfig()) return
      const day = todayIn(REMINDER_TIME_ZONE, new Date(event.ts ?? Date.now()))
      const prefix = kind === 'reminder' ? '' : `${kind}:`
      let cursor: string | null = null
      let page = 0
      do {
        const after: string | null = cursor
        const userIds: string[] = await step.run(`find-calls-${page}`, () =>
          usersToCall(kind, day, after),
        )
        if (userIds.length)
          await step.sendEvent(
            `request-calls-${page}`,
            userIds.map((userId) => ({
              name: REMINDER_CALL_EVENT,
              data: {
                userId,
                kind,
                day,
                dedupeKey: `${prefix}${userId}:${day}`,
                test: false,
              },
            })),
          )
        cursor = userIds.length === PAGE ? userIds[PAGE - 1] : null
        page++
      } while (cursor)
    },
  )

/**
 * Às 10h, liga para quem autorizou e ainda tem algo vencendo hoje. Uma ligação
 * por pessoa, com tudo junto.
 */
export const callReminders = requestCalls('reminder', 'call-reminders', 10)

/** Às 20h, liga para quem escolheu este dia da semana e conta como foi o dia. */
export const callAtNight = requestCalls('night', 'call-at-night', 20)

export async function usersToCall(
  kind: ScheduledCall,
  day: string,
  after: string | null,
) {
  const users = await prisma.user.findMany({
    where: { ...(after ? { id: { gt: after } } : {}), ...RECIPIENTS[kind](day) },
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
      if (!request.test && !withinCallHours(request.kind, request.day))
        return null
      return dialCall(request)
    })
    if (!open) return
    await limitCall(step, open)
  },
)

type Step = Parameters<Parameters<typeof inngest.createFunction>[1]>[0]['step']

/** Deixa a conversa seguir, avisa que está no fim e desliga em 2 minutos. */
export async function limitCall(
  step: Step,
  { id, sessionId }: { id: string; sessionId: string | null },
) {
  await step.sleep('talk', TALK_MS - WATCH_MS - GOODBYE_MS)
  if (sessionId) await step.run('wrap-up', () => wrapUpCall(sessionId))
  await step.sleep('goodbye', GOODBYE_MS)
  await step.run('hang-up', () => finishDial(id))
}

export function withinCallHours(kind: ScheduledCall, day: string, now = new Date()) {
  const hour = hourIn(REMINDER_TIME_ZONE, now)
  const { from, until } = HOURS[kind]
  return day === todayIn(REMINDER_TIME_ZONE, now) && hour >= from && hour < until
}
