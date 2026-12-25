// O que foi contado na ligação, a partir da resposta da IA. É cálculo puro (sem
// rede nem banco), para poder ser testado.
import { z } from 'zod'

import {
  nullable,
  object,
  parseDocumentDate,
} from '@/lib/whatsapp-assistant/document'

/** Mais que isso não cabe em 2 minutos de conversa. */
const MAX_ENTRIES = 30
/** Acima disso é erro de transcrição, não um gasto contado por telefone. */
const MAX_AMOUNT = 10_000_000

export const callEntriesJsonSchema = object({
  entries: {
    type: 'array',
    items: object({
      direction: { type: 'string', enum: ['expanse', 'income'] },
      amount: nullable('number', 'Valor total, ou null se não foi dito'),
      description: nullable('string', 'Curta, ex.: "Almoço", "Uber"'),
      date: nullable('string', 'AAAA-MM-DD, ou null se nenhum dia foi dito'),
      category: nullable('string', 'Uma das categorias da pessoa, ou null'),
      reminder: nullable('integer', 'Número do lembrete quitado, ou null'),
    }),
  },
})

const text = (max: number) =>
  z
    .string()
    .trim()
    .transform((value) => value.slice(0, max) || null)
    .nullable()
    .catch(null)

const EntrySchema = z.object({
  direction: z.enum(['expanse', 'income']),
  amount: z.number().finite().positive().max(MAX_AMOUNT).nullable(),
  description: text(180),
  date: z.unknown().transform(parseDocumentDate),
  category: text(60),
  reminder: z.number().int().nullable().catch(null),
})

export type CallEntryReading = {
  type: 'expanse' | 'income'
  amount: number
  /** Nula se a pessoa só disse o valor. */
  description: string | null
  /** AAAA-MM-DD, nunca depois de hoje. */
  date: string
  category: string | null
  /** Lembrete que este lançamento quita. */
  reminder: OpenReminder | null
}

/** Conta ou valor a receber em aberto, numerado na ordem da lista. */
export type OpenReminder = {
  id: string
  kind: string
  title: string
  remaining: number
  dueDate: string
}

/**
 * Fica só com o que tem valor; sem data dita, ou no futuro, vale hoje. Quem diz
 * "já paguei a luz" sem dizer quanto quita o valor do lembrete.
 */
export function interpretCallEntries(
  raw: unknown,
  today: string,
  reminders: OpenReminder[] = [],
): CallEntryReading[] {
  const { entries } = z.object({ entries: z.array(z.unknown()) }).parse(raw)
  const settled = new Set<string>()
  return entries
    .flatMap((entry) => {
      const { data } = EntrySchema.safeParse(entry)
      if (!data) return []
      const reminder = reminders[(data.reminder ?? 0) - 1] ?? null
      const amount =
        Math.round((data.amount ?? reminder?.remaining ?? 0) * 100) / 100
      if (!amount || (reminder && settled.has(reminder.id))) return []
      if (reminder) settled.add(reminder.id)
      const type = !reminder
        ? data.direction
        : reminder.kind === 'receivable'
          ? ('income' as const)
          : ('expanse' as const)
      return {
        type,
        amount,
        description: reminder?.title ?? data.description,
        reminder,
        date: data.date && data.date <= today ? data.date : today,
        category: data.category,
      }
    })
    .slice(0, MAX_ENTRIES)
}
