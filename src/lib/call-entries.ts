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
  amount: z.number().finite().positive().max(MAX_AMOUNT),
  description: text(180),
  date: z.unknown().transform(parseDocumentDate),
  category: text(60),
})

export type CallEntryReading = {
  type: 'expanse' | 'income'
  amount: number
  /** Nula se a pessoa só disse o valor. */
  description: string | null
  /** AAAA-MM-DD, nunca depois de hoje. */
  date: string
  category: string | null
}

/** Fica só com o que tem valor; sem data dita, ou no futuro, vale hoje. */
export function interpretCallEntries(
  raw: unknown,
  today: string,
): CallEntryReading[] {
  const { entries } = z.object({ entries: z.array(z.unknown()) }).parse(raw)
  return entries
    .flatMap((entry) => {
      const { data } = EntrySchema.safeParse(entry)
      const amount = Math.round((data?.amount ?? 0) * 100) / 100
      if (!data || !amount) return []
      return {
        type: data.direction,
        amount,
        description: data.description,
        date: data.date && data.date <= today ? data.date : today,
        category: data.category,
      }
    })
    .slice(0, MAX_ENTRIES)
}
