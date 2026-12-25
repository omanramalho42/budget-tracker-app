import { z } from 'zod'

import { inngest } from '@/lib/inngest/client'
import { giveUpCallEntries, readCallEntries } from '@/lib/monny-call'
import { REMINDER_TIME_ZONE, todayIn } from '@/lib/reminders'
import { dialCall, finishDial } from '@/lib/reminder-call'

export const MONNY_CALL_EVENT = 'app/monny.call.requested'
/** Depois disso a pessoa já não está esperando o telefone tocar. */
const STALE_MS = 3 * 60_000

const requestSchema = z.object({
  userId: z.string().uuid(),
  dedupeKey: z.string(),
})

/** "Monny, me liga": liga, ouve os gastos e deixa os lançamentos para confirmar. */
export const answerCallRequest = inngest.createFunction(
  {
    id: 'answer-call-request',
    triggers: { event: MONNY_CALL_EVENT },
    concurrency: [{ limit: 5 }, { limit: 1, key: 'event.data.userId' }],
    checkpointing: false,
  },
  async ({ event, step }) => {
    const { userId, dedupeKey } = requestSchema.parse(event.data)
    const askedAt = event.ts ?? Date.now()
    // a etapa fica conectada até o fim da conversa: é assim que ela é ouvida
    const open = await step.run('talk', async () => {
      if (Date.now() - askedAt > STALE_MS) return null
      return dialCall({
        userId,
        kind: 'talk',
        dedupeKey,
        day: todayIn(REMINDER_TIME_ZONE),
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
