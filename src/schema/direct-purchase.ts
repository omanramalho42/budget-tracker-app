import { z } from 'zod'

import { isValidCnpj, normalizeCnpj } from '@/lib/cnpj'
import { AddOfferSchema } from '@/schema/purchase'
import { TransactionItemSchema } from '@/schema/transaction'

const id = z.string().uuid()
const title = AddOfferSchema.shape.title
const price = AddOfferSchema.shape.price
const merchant = z.string().trim().max(180)
const description = z.string().trim().max(500)
const warrantyMonths = z.number().int().min(0).max(120)
const items = z.array(TransactionItemSchema).max(300)
/** Vazio ou um CNPJ de verdade. */
const cnpj = z
  .string()
  .transform(normalizeCnpj)
  .refine((value) => !value || isValidCnpj(value))

/** Produto já comprado, sem passar pela busca nem pelos desejos. */
export const AddPurchaseSchema = z.object({
  title,
  description,
  price,
  /** Total da nota, que pode ter outros itens além deste produto. */
  total: price,
  date: z.string().date(),
  merchant,
  cnpj,
  category: z.string().trim().max(100),
  accountId: id.nullable(),
  warrantyMonths,
  /** Falso quando o gasto já está em Transações. */
  record: z.boolean(),
  items,
  /** Foto que a leitura da nota já guardou. */
  invoiceUrl: z.string().url().max(500).nullable(),
})
export type AddPurchaseInput = z.input<typeof AddPurchaseSchema>

export const EditPurchaseSchema = z.object({
  id,
  title,
  description,
  merchant,
  cnpj,
  /** Null: a garantia continua como está. */
  warrantyMonths: warrantyMonths.nullable(),
})
export type EditPurchaseInput = z.input<typeof EditPurchaseSchema>

export const ApplyInvoiceSchema = z.object({
  id,
  url: z.string().url().max(500),
  cnpj: z.string().transform(normalizeCnpj),
  merchant,
  items,
})
export type ApplyInvoiceInput = z.input<typeof ApplyInvoiceSchema>
