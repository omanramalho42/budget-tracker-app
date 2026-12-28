import { z } from 'zod'

import { AddOfferSchema } from '@/schema/purchase'

const id = z.string().uuid()
const day = AddOfferSchema.shape.estimatedDeliveryAt

export const WishIdSchema = id

export const SaveWishSchema = z.object({
  /** Sem ele, cria um desejo novo. */
  id: id.nullish(),
  title: AddOfferSchema.shape.title,
  price: AddOfferSchema.shape.price,
  merchant: AddOfferSchema.shape.merchant,
  productUrl: AddOfferSchema.shape.productUrl,
  wantedAt: day,
})
export type SaveWishInput = z.input<typeof SaveWishSchema>

export const WishActionSchema = z.object({
  id,
  action: z.enum(['keep', 'drop', 'restore', 'mute', 'unmute']),
})
export type WishActionInput = z.infer<typeof WishActionSchema>

export const BuyWishSchema = z.object({
  id,
  amount: AddOfferSchema.shape.price,
  date: z.string().date(),
  accountId: id.nullable(),
  /** Nome da categoria; vazio: sem categoria. */
  category: z.string().trim().max(100),
  warrantyMonths: z.number().int().min(0).max(120),
})
export type BuyWishInput = z.input<typeof BuyWishSchema>

export const PROOF_KINDS = ['invoice', 'receipt'] as const
export type ProofKind = (typeof PROOF_KINDS)[number]
