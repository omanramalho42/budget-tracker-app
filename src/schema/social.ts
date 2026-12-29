import { z } from 'zod'

/** O @ da pessoa: letras sem acento, números, ponto e sublinhado. */
export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .transform((value) => value.replace(/^@/, ''))
  .pipe(z.string().regex(/^[a-z0-9](?:[a-z0-9._]{1,18})[a-z0-9_]$/))

/** Quem é convidado: pelo @ encontrado na busca ou da lista de amigos. */
export const targetSchema = z.union([
  z.object({ username: usernameSchema }).strict(),
  z.object({ friendId: z.string().uuid() }).strict(),
])
export type InviteTarget = z.infer<typeof targetSchema>

export const linkSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('friend') }),
  z.object({ kind: z.literal('goal'), goalId: z.string().uuid() }),
  z.object({ kind: z.literal('bill'), shareId: z.string().uuid() }),
  z.object({ kind: z.literal('items'), itemsId: z.string().uuid() }),
])
export type InviteLinkInput = z.infer<typeof linkSchema>

export const MAX_BILL_PEOPLE = 20
const cents = z.number().int().min(1).max(1_000_000_000)

export const billSchema = z
  .object({
    title: z.string().trim().min(1).max(80),
    totalCents: cents,
    date: z.string().date(),
    people: z
      .array(
        z.union([
          z.object({ friendId: z.string().uuid(), cents }).strict(),
          z.object({ name: z.string().trim().min(1).max(40), cents }).strict(),
        ]),
      )
      .min(1)
      .max(MAX_BILL_PEOPLE),
    /** Lança o valor cheio como gasto de quem pagou. */
    record: z.boolean(),
    transactionId: z.string().uuid().optional(),
  })
  .refine(
    ({ totalCents, people }) =>
      people.reduce((sum, person) => sum + person.cents, 0) <= totalCents,
  )
export type BillInput = z.infer<typeof billSchema>

export const SOCIAL_ERRORS = [
  'failed',
  'invalid',
  'notFound',
  'expired',
  'own',
  'taken',
  'recently',
  'tooMany',
  'full',
  'alreadyIn',
  'notFriend',
  'alreadySplit',
  'changed',
  'currency',
] as const
export type SocialErrorCode = (typeof SOCIAL_ERRORS)[number]
