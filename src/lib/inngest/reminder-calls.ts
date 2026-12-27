import { z } from 'zod'

import { GOODBYE_MS, TALK_MS, WATCH_MS } from '@/lib/call-script'
import { inngest } from '@/lib/inngest/client'
import { prisma } from '@/lib/prisma'
import { callConfig, wrapUpCall } from '@/lib/phone-call'
import { dialCall, finishDial } from '@/lib/reminder-call'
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
  dedupeKey: z.string(),
  day: z.string(),
  test: z.boolean(),
})

/** Uma fila atrasada não liga fora deste horário. */
const HOURS = { from: 9, until: 18 }
const TEST_MAX_AGE_MS = 2 * 60_000

type Recipients = NonNullable<
  Parameters<typeof prisma.user.findMany>[0]
>['where']

/** Procura quem recebe a ligação agora, em páginas, e pede uma para cada pessoa. */
export const requestCalls = ({
  id,
  hours,
  recipients,
  request,
}: {
  id: string
  /** Horas do cron, no fuso dos avisos. */
  hours: string
  recipients: (day: string, hour: number) => Recipients
  request: (
    userId: string,
    day: string,
    hour: number,
  ) => { name: string; data: Record<string, unknown> }
}) =>
  inngest.createFunction(
    {
      id,
      triggers: { cron: `TZ=${REMINDER_TIME_ZONE} 0 ${hours} * * *` },
      concurrency: { limit: 1 },
    },
    async ({ event, step }) => {
      if (!callConfig()) return
      const now = new Date(event.ts ?? Date.now())
      const day = todayIn(REMINDER_TIME_ZONE, now)
      const hour = hourIn(REMINDER_TIME_ZONE, now)
      let cursor: string | null = null
      let page = 0
      do {
        const after: string | null = cursor
        const userIds: string[] = await step.run(`find-calls-${page}`, () =>
          usersToCall(recipients(day, hour), after),
        )
        if (userIds.length)
          await step.sendEvent(
            `request-calls-${page}`,
            userIds.map((userId) => request(userId, day, hour)),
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
export const callReminders = requestCalls({
  id: 'call-reminders',
  hours: '10',
  recipients: (day) => ({
    budgetNotificationPreference: { callEnabledAt: { not: null } },
    reminders: {
      some: { settledAt: null, pausedAt: null, dueDate: parseDay(day) },
    },
  }),
  request: (userId, day) => ({
    name: REMINDER_CALL_EVENT,
    data: { userId, day, dedupeKey: `${userId}:${day}`, test: false },
  }),
})

async function usersToCall(where: Recipients, after: string | null) {
  const users = await prisma.user.findMany({
    where: { ...(after ? { id: { gt: after } } : {}), ...where },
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
      if (request.test && event.ts && Date.now() - event.ts > TEST_MAX_AGE_MS)
        return null
      if (!request.test && !withinCallHours(request.day, HOURS))
        return null
      return dialCall({ ...request, kind: 'reminder' })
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

export function withinCallHours(
  day: string,
  { from, until }: { from: number; until: number },
  now = new Date(),
) {
  const hour = hourIn(REMINDER_TIME_ZONE, now)
  return day === todayIn(REMINDER_TIME_ZONE, now) && hour >= from && hour < until
}
