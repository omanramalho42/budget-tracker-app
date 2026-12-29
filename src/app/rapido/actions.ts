'use server'

import { z } from 'zod'

import { SetDefaultBankAccount } from '@/app/(dashboard)/_actions/accounts'
import { CreateTransaction } from '@/app/(dashboard)/transactions/_actions/transactions/transactions'
import { parseDay } from '@/lib/reminders'

const quickSchema = z.object({
  type: z.enum(['expanse', 'income']),
  name: z.string().trim().min(1).max(120),
  cents: z.number().int().min(1).max(1_000_000_000),
  category: z.string().trim().min(1).max(60).optional(),
  accountId: z.string().uuid().nullable(),
  /** Passa a ser a conta principal. */
  makeMain: z.boolean(),
  /** O dia de quem usa, que à noite já é outro em UTC. */
  day: z.string().date(),
})
export type QuickInput = z.infer<typeof quickSchema>

export async function SaveQuickEntry(input: QuickInput) {
  const { type, name, cents, category, accountId, makeMain, day } =
    quickSchema.parse(input)
  await CreateTransaction({
    type,
    category,
    accountId,
    description: name,
    amount: cents / 100,
    date: parseDay(day),
  })
  if (!makeMain || !accountId) return
  try {
    await SetDefaultBankAccount({ id: accountId })
  } catch (error) {
    // o lançamento já está salvo: repetir por causa disto o duplicaria
    console.error('Não foi possível fixar a conta principal.', error)
  }
}
