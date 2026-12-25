import { z } from 'zod'

import { DEBTOR_CHANNELS, RECURRENCES, REMINDER_KINDS } from '@/lib/reminders'
import { ReminderSchema, type ReminderInput } from '@/schema/reminder'

/** O que o Monny entendeu da conversa. */
const toolInput = z.object({
  kind: z.enum(REMINDER_KINDS),
  title: z.string(),
  amount: z.number(),
  dueDate: z.string(),
  recurrence: z.enum(RECURRENCES).nullish(),
  phone: z.string().nullish(),
})

/**
 * Completa o que veio da conversa com as mesmas escolhas iniciais do
 * formulário. Null se algum dado não servir.
 */
export function toReminderDraft(value: unknown): ReminderInput | null {
  const input = toolInput.safeParse(value)
  if (!input.success) return null
  const { kind, title, amount, dueDate, recurrence, phone } = input.data
  const receivable = kind === 'receivable'
  const draft = ReminderSchema.safeParse({
    kind,
    title,
    amount,
    dueDate,
    recurrence: recurrence ?? null,
    daysBefore: receivable ? 0 : 3,
    hour: receivable ? 9 : 8,
    phone: (receivable && phone) || '',
    // a ligação gasta créditos: só com a escolha da pessoa
    channels: DEBTOR_CHANNELS.filter((channel) => channel !== 'call'),
    category: '',
  } satisfies ReminderInput)
  return draft.success ? draft.data : null
}
