import { z } from 'zod'

import { Currencies } from '@/lib/currencies'

const CURRENCY_CODES = Currencies.map((c) => c.value) as [
  (typeof Currencies)[number]['value'],
  ...(typeof Currencies)[number]['value'][],
]

export const BANK_ACCOUNT_TYPES = [
  'CHECKING',
  'SAVINGS',
  'CREDIT_CARD',
  'WALLET',
  'INVESTMENT',
] as const

export const BankAccountTypeLabel: Record<
  (typeof BANK_ACCOUNT_TYPES)[number],
  string
> = {
  CHECKING: 'Conta corrente',
  SAVINGS: 'Poupança',
  CREDIT_CARD: 'Cartão de crédito',
  WALLET: 'Carteira / dinheiro',
  INVESTMENT: 'Investimentos',
}

// Instituições sugeridas (o usuário também pode digitar outra)
export const BANK_INSTITUTIONS = [
  { name: 'Bradesco', color: '#cc092f' },
  { name: 'Santander', color: '#ec0000' },
  { name: 'Itaú', color: '#ec7000' },
  { name: 'Banco do Brasil', color: '#f8d117' },
  { name: 'Caixa', color: '#005ca9' },
  { name: 'Nubank', color: '#820ad1' },
  { name: 'Inter', color: '#ff7a00' },
  { name: 'C6 Bank', color: '#2b2b2b' },
  { name: 'BTG Pactual', color: '#0a2c5a' },
  { name: 'Mercado Pago', color: '#00b1ea' },
  { name: 'PicPay', color: '#21c25e' },
  { name: 'Outro', color: '#8b5cf6' },
] as const

export const CreateBankAccountSchema = z.object({
  name: z.string().min(2).max(40),
  institution: z.string().max(40).optional(),
  type: z.enum(BANK_ACCOUNT_TYPES).default('CHECKING'),
  initialBalance: z.coerce.number().default(0),
  creditLimit: z.coerce.number().min(0).nullable().optional(),
  color: z.string().max(20).optional(),
  isDefault: z.boolean().default(false).optional(),
  // moeda da conta; sem valor, usa a moeda escolhida no /wizard
  currency: z.enum(CURRENCY_CODES).optional(),
})

export type CreateBankAccountSchemaType = z.infer<
  typeof CreateBankAccountSchema
>

export const DeleteBankAccountSchema = z.object({
  id: z.string().uuid(),
})

export type DeleteBankAccountSchemaType = z.infer<
  typeof DeleteBankAccountSchema
>
