import { z } from 'zod'

/** Um item da fatura como vai para a outra pessoa. */
export const sharedItemSchema = z.object({
  date: z.string().date(),
  description: z.string().trim().min(1).max(200),
  amount: z.number().positive().max(100_000_000),
  isRecurring: z.boolean(),
  installmentCurrent: z.number().int().min(1).max(999).nullable(),
  installmentTotal: z.number().int().min(1).max(999).nullable(),
  /** Sugestão da leitura; só vale se a pessoa tiver a categoria. */
  category: z.string().max(60).nullable(),
  occurrence: z.number().int().min(1).max(999),
})
export type SharedItem = z.infer<typeof sharedItemSchema>

export const sendItemsSchema = z.object({
  /** Vazio: a pessoa recebe por link. */
  friendId: z.string().uuid().nullable(),
  issuer: z.string().trim().max(80).nullable(),
  note: z.string().trim().max(280),
  entries: z.array(sharedItemSchema).min(1).max(300),
})
export type SendItemsInput = z.infer<typeof sendItemsSchema>

export const takeItemsSchema = z.object({
  id: z.string().uuid(),
  accountId: z.string().uuid().nullable(),
  picks: z
    .array(
      z.object({
        index: z.number().int().min(0),
        category: z.string().trim().min(1).max(60).nullable(),
      }),
    )
    .min(1)
    .max(300)
    .refine(
      (picks) => new Set(picks.map(({ index }) => index)).size === picks.length,
    ),
})
export type TakeItemsInput = z.infer<typeof takeItemsSchema>

type ShareState = {
  status: string
  applied: number[]
  senderTook: boolean
  count: number
}

/** O que voltou para quem enviou: tudo, se recusado, ou o que não foi aceito. */
export function returnedItems({
  status,
  applied,
  senderTook,
  count,
}: ShareState) {
  if (senderTook || (status !== 'declined' && status !== 'applied')) return []
  const taken = new Set(status === 'applied' ? applied : [])
  return Array.from({ length: count }, (_, index) => index).filter(
    (index) => !taken.has(index),
  )
}
