import { z } from 'zod'

import { inngest } from '@/lib/inngest/client'
import { requestCalls, withinCallHours } from '@/lib/inngest/reminder-calls'
import { giveUpCallEntries, readCallEntries } from '@/lib/monny-call'
import {
  parseDay,
  REMINDER_HOURS,
  REMINDER_TIME_ZONE,
  todayIn,
} from '@/lib/reminders'
import { dialCall, finishDial } from '@/lib/reminder-call'

export const MONNY_CALL_EVENT = 'app/monny.call.requested'
/** Depois disso a pessoa já não está esperando o telefone tocar. */
const STALE_MS = 3 * 60_000

const requestSchema = z.object({
  userId: z.string().uuid(),
  dedupeKey: z.string(),
  /** Só na ligação marcada: o dia e a hora escolhidos. */
  scheduled: z.object({ day: z.string(), hour: z.number() }).optional(),
})

/** Na hora que cada pessoa escolheu, liga para conversar sobre o dia. */
export const callAboutDay = requestCalls({
  // o nome antigo evita que o Inngest trate como outra função
  id: 'call-at-night',
  hours: `${REMINDER_HOURS[0]}-${REMINDER_HOURS[REMINDER_HOURS.length - 1]}`,
  recipients: (day, hour) => ({
    budgetNotificationPreference: {
      nightCallDays: { has: parseDay(day).getUTCDay() },
      nightCallHour: hour,
    },
  }),
  request: (userId, day, hour) => ({
    name: MONNY_CALL_EVENT,
    data: {
      userId,
      dedupeKey: `night:${userId}:${day}`,
      scheduled: { day, hour },
    },
  }),
})

/** Liga, conversa sobre o dia e deixa os lançamentos para confirmar. */
export const answerCallRequest = inngest.createFunction(
  {
    id: 'answer-call-request',
    triggers: { event: MONNY_CALL_EVENT },
    concurrency: [{ limit: 5 }, { limit: 1, key: 'event.data.userId' }],
    checkpointing: false,
  },
  async ({ event, step }) => {
    const { userId, dedupeKey, scheduled } = requestSchema.parse(event.data)
    const askedAt = event.ts ?? Date.now()
    // a etapa fica conectada até o fim da conversa: é assim que ela é ouvida
    const open = await step.run('talk', async () => {
      const late = scheduled
        ? !withinCallHours(scheduled.day, {
            from: scheduled.hour,
            until: scheduled.hour + 1,
          })
        : Date.now() - askedAt > STALE_MS
      if (late) return null
      return dialCall({
        userId,
        kind: scheduled ? 'night' : 'talk',
        dedupeKey,
        day: scheduled?.day ?? todayIn(REMINDER_TIME_ZONE),
        test: false,
      })
    })
    if (open) await step.run('hang-up', () => finishDial(open.id))
    try {
      await step.run('read-entries', () => readCallEntries(dedupeKey))
    } catch (error) {
      console.error('Falha ao ler os lançamentos da ligação.', error)
      await step.run('give-up', () => giveUpCallEntries(dedupeKey))
    }
  },
)
