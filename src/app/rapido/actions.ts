'use server'

import { z } from 'zod'

import { SetDefaultBankAccount } from '@/app/(dashboard)/_actions/accounts'
import { CreateTransaction } from '@/app/(dashboard)/transactions/_actions/transactions/transactions'
import { isValidCnpj, normalizeCnpj } from '@/lib/cnpj'
import { isReceiptPhoto } from '@/lib/receipt-photos'
import { parseDay } from '@/lib/reminders'
import { TransactionItemSchema } from '@/schema/transaction'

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
  /** O que o scanner leu da nota, além do valor e do nome. */
  receipt: z
    .object({
      url: z.string().max(500),
      merchant: z.string().trim().max(180),
      cnpj: z.string().transform(normalizeCnpj),
      items: z.array(TransactionItemSchema).max(300),
    })
    .optional(),
})
export type QuickInput = z.input<typeof quickSchema>

export async function SaveQuickEntry(input: QuickInput) {
  const { type, name, cents, category, accountId, makeMain, day, receipt } =
    quickSchema.parse(input)
  await CreateTransaction({
    type,
    category,
    accountId,
    description: name,
    amount: cents / 100,
    date: parseDay(day),
    ...(receipt && {
      merchant: receipt.merchant,
      // um CNPJ mal lido não pode impedir o lançamento
      cnpj: isValidCnpj(receipt.cnpj) ? receipt.cnpj : '',
      receiptUrl: isReceiptPhoto(receipt.url) ? receipt.url : null,
      items: receipt.items,
    }),
  })
  if (!makeMain || !accountId) return
  try {
    await SetDefaultBankAccount({ id: accountId })
  } catch (error) {
    // o lançamento já está salvo: repetir por causa disto o duplicaria
    console.error('Não foi possível fixar a conta principal.', error)
  }
}
