import 'server-only'
import { z } from 'zod'
import { itemKinds, type ItemKind } from '@/lib/item-kinds'
import { request } from './request'

const text = z.string()
const nullableText = z.string().nullable()
const cents = z.number()

const consentSchema = z.object({
  enabled: z.boolean(),
  syncedAt: nullableText,
})

export const storeSchema = z.object({
  name: text,
  district: nullableText,
  city: nullableText,
  state: nullableText,
  distanceKm: z.number().nullable(),
})
// os padrões valem para uma versão do serviço anterior às medidas
const measure = z.enum(['kg', 'L'])
const measureFields = {
  /** Embalagem ("2 L"); null se o nome não disser. */
  size: nullableText.default(null),
  /** "kg" ou "L" se o preço já é por medida, e não da embalagem. */
  soldBy: measure.nullable().default(null),
  perMeasure: z.object({ cents, measure }).nullable().default(null),
}
export const offerSchema = z.object({
  product: text,
  priceCents: cents,
  observedOn: text,
  mine: z.boolean(),
  ...measureFields,
})

// os padrões valem para uma versão do serviço anterior aos tipos de gasto
const kind = z.enum(itemKinds)
const searchSchema = z.object({
  kind: kind.default('recurring'),
  /** Tipos encontrados, do mais comum para o menos comum. */
  kinds: z.array(z.object({ kind, count: z.number() })).default([]),
  /** Só em serviços e compras avulsas. */
  range: z
    .object({
      lowCents: cents,
      medianCents: cents,
      highCents: cents,
      stores: z.number(),
      /** false: são itens parecidos, e não o mesmo. */
      sameProduct: z.boolean(),
    })
    .nullable()
    .default(null),
  /** Lojas próximas do mesmo ramo, sem preço para o que foi buscado. */
  relatedStores: z
    .array(storeSchema.extend({ cnpj: text, activity: nullableText }))
    .default([]),
  results: z.array(
    offerSchema.extend({
      cnpj: text,
      store: storeSchema,
      /** `id` da opção em `options`. */
      option: text.default(''),
      detail: nullableText.default(null),
      previous: offerSchema.nullable(),
    }),
  ),
  /** Produtos e tamanhos diferentes que atendem à busca. */
  options: z
    .array(
      z.object({
        id: text,
        product: text,
        lowCents: cents,
        stores: z.number(),
        ...measureFields,
      }),
    )
    .default([]),
  /** Tamanho usado no histórico e nas cidades. */
  referenceSize: nullableText,
  history: z.array(
    z.object({ month: text, minCents: cents, medianCents: cents }),
  ),
  cities: z.array(z.object({ city: text, medianCents: cents })),
})

const planSchema = z.object({
  stops: z.array(
    z.object({
      cnpj: text,
      items: z.array(z.object({ index: z.number(), offer: offerSchema })),
    }),
  ),
  missing: z.array(z.number()),
  productsCents: cents,
  km: z.number().nullable(),
  tripCents: cents.nullable(),
  totalCents: cents,
})
const basketSchema = z.object({
  items: z.array(
    z.object({ name: text, quantity: z.number(), comparedSize: nullableText }),
  ),
  single: z.array(planSchema),
  split: planSchema.nullable(),
  usual: planSchema.nullable(),
  fuel: z
    .object({
      station: offerSchema.extend({ cnpj: text, store: storeSchema }),
      medianCents: cents,
    })
    .nullable(),
  stores: z.record(storeSchema),
})

export type PriceSearch = z.infer<typeof searchSchema>
export type PurchasePlan = z.infer<typeof planSchema>
export type BasketResult = z.infer<typeof basketSchema>
export type Point = { lat: number; lng: number }
export type SharedPrice = {
  id: string
  cnpj: string
  store: string
  product: string
  priceCents: number
  date: string
  kind: ItemKind | null
  detail: string | null
}

export const userPath = (userId: string, action: string) =>
  `/users/${encodeURIComponent(userId)}/${action}`

export async function send<T>(
  schema: z.ZodType<T, z.ZodTypeDef, unknown>,
  path: string,
  init?: Parameters<typeof request>[1],
) {
  const result = await request(path, init)
  if (!result) throw new Error('O microsserviço não conhece essa rota')
  return schema.parse(result.data)
}

export const getPriceConsent = (userId: string) =>
  send(consentSchema, userPath(userId, 'consent'))

/** Desativar apaga todos os preços que a pessoa compartilhou. */
export const setPriceConsent = (userId: string, enabled: boolean) =>
  send(consentSchema, userPath(userId, 'consent'), {
    method: enabled ? 'PUT' : 'DELETE',
  })

/** Troca todos os preços da pessoa pelos enviados. */
export const replaceSharedPrices = (
  userId: string,
  observations: SharedPrice[],
) =>
  send(z.object({ saved: z.number() }), userPath(userId, 'observations'), {
    method: 'PUT',
    body: { observations },
    timeoutMs: 20_000,
  })

export const searchSharedPrices = (
  userId: string,
  input: {
    query: string
    origin: Point | null
    radiusKm: number
    kind: ItemKind | null
  },
) =>
  send(searchSchema, userPath(userId, 'prices'), {
    method: 'POST',
    body: input,
  })

export const planPurchase = (
  userId: string,
  input: {
    items: { name: string; quantity: number }[]
    origin: Point | null
    radiusKm: number
    kmPerLiter: number
    fuel: 'gasolina' | 'etanol' | 'diesel'
    fuelPriceCents: number | null
  },
) =>
  send(basketSchema, userPath(userId, 'basket'), {
    method: 'POST',
    body: input,
    timeoutMs: 15_000,
  })

/** Busca o endereço de algumas lojas novas. Devolve quantas faltam. */
export const locateStores = () =>
  send(z.object({ remaining: z.number() }), '/stores/locate', {
    method: 'POST',
    timeoutMs: 28_000,
  })
