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

// Cadastro de cartão de crédito: nome, limite e os dias de fechamento e
// vencimento da fatura. Por baixo é uma BankAccount do tipo CREDIT_CARD.
const dayOfMonth = (label: string) =>
  z.coerce
    .number({ invalid_type_error: `Escolha o dia do ${label}` })
    .int()
    .min(1, `Escolha o dia do ${label}`)
    .max(31, `Escolha um dia entre 1 e 31`)

export const CARD_COLORS = [
  '#ff5a1f',
  '#820ad1',
  '#ec0000',
  '#005ca9',
  '#21c25e',
  '#f8d117',
  '#0ea5e9',
  '#64748b',
] as const

export const CreditCardSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Dê um nome com pelo menos 2 letras')
    .max(40, 'Use no máximo 40 caracteres'),
  creditLimit: z.coerce
    .number({ invalid_type_error: 'Informe o limite' })
    .positive('Informe um limite maior que zero'),
  closingDay: dayOfMonth('fechamento'),
  dueDay: dayOfMonth('vencimento'),
  color: z.string().max(20).optional(),
  isDefault: z.boolean().default(false).optional(),
})

export type CreditCardSchemaType = z.infer<typeof CreditCardSchema>

export const UpdateCreditCardSchema = CreditCardSchema.extend({
  id: z.string().uuid(),
})

export type UpdateCreditCardSchemaType = z.infer<typeof UpdateCreditCardSchema>
