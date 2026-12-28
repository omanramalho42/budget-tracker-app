import { z } from 'zod'

import { formatDay, parseDay } from '@/lib/reminders'

export const MAX_WISHES = 10

const money = z
  .number()
  .finite()
  .max(100_000_000)
  .transform((value) => Math.round(value * 100) / 100)
const day = z
  .string()
  .date()
  // "2027-02-30" passa pelo formato, mas viraria 2 de março
  .refine((value) => formatDay(parseDay(value)) === value)
const webUrl = z
  .string()
  .trim()
  .url()
  .max(2000)
  .refine((value) => /^https?:\/\//i.test(value))

export const PURCHASE_PAYMENTS = ['PIX', 'CREDIT_CARD', 'LINK'] as const

/** Uma opção com preço conhecido, dita no chat ou digitada no cartão. */
const offerFields = {
  title: z.string().trim().min(1).max(200),
  price: money.refine((value) => value >= 0.01),
  shippingCost: money.refine((value) => value >= 0).nullish(),
  merchant: z.string().trim().max(80).nullish(),
  productUrl: webUrl.nullish(),
  estimatedDeliveryAt: day.nullish(),
  paymentMethod: z.enum(PURCHASE_PAYMENTS).nullish(),
  paymentPayload: z.string().trim().max(2000).nullish(),
}

/** O que a pessoa quer comprar. Sem preço, o Monny procura ofertas. */
export const WishSchema = z.object({
  title: offerFields.title,
  recipient: z.string().trim().max(60).nullish(),
})
export type Wish = z.infer<typeof WishSchema>

export const PreparePurchaseSchema = z.object({
  title: z.string().trim().min(1).max(80),
  category: z.string().trim().max(100).nullish(),
  budget: money.refine((value) => value >= 0.01).nullish(),
  deliveryDeadline: day.nullish(),
  /** Quando pretende comprar. */
  buyAt: day.nullish(),
  items: z
    .array(
      z.object({
        ...offerFields,
        recipient: WishSchema.shape.recipient,
        price: offerFields.price.nullish(),
      }),
    )
    .min(1)
    .max(MAX_WISHES),
})
export type PreparePurchaseInput = z.infer<typeof PreparePurchaseSchema>

/** Pedido feito na aba de compras, sem conversar: só produtos sem preço. */
export const StartPurchaseSchema = z.object({
  items: z.array(offerFields.title).min(1).max(MAX_WISHES),
  category: PreparePurchaseSchema.shape.category,
  budget: PreparePurchaseSchema.shape.budget,
  deliveryDeadline: PreparePurchaseSchema.shape.deliveryDeadline,
  buyAt: PreparePurchaseSchema.shape.buyAt,
})
export type StartPurchaseInput = z.infer<typeof StartPurchaseSchema>

const id = z.string().uuid()
export const PurchaseIdSchema = id

export const AddOfferSchema = z.object({
  bundleId: id,
  slot: z.number().int().min(0).max(MAX_WISHES),
  ...offerFields,
})
export type AddOfferInput = z.infer<typeof AddOfferSchema>

export const SetOfferSchema = z.object({
  itemId: id,
  status: z.enum(['SELECTED', 'CANDIDATE', 'DISCARDED']),
})
export type SetOfferInput = z.infer<typeof SetOfferSchema>

export const ApprovePurchaseSchema = z.object({
  id,
  /** O total que estava na tela: se mudou, a pessoa confere de novo. */
  seenTotal: z.number().finite(),
  /** Ela viu o aviso de que passa do teto e quis aprovar assim mesmo. */
  acceptOver: z.boolean(),
  accountId: id.nullable(),
})
export type ApprovePurchaseInput = z.infer<typeof ApprovePurchaseSchema>
