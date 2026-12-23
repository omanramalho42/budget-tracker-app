import 'server-only'
import { z } from 'zod'
import type { ItemKind } from '@/lib/item-kinds'
import { offerSchema, send, storeSchema, userPath, type Point } from './prices'

const mapSchema = z.object({
  /** Nomes da lista de compras, na ordem de `offers`. */
  items: z.array(z.string()),
  stores: z.array(
    storeSchema.extend({
      cnpj: z.string(),
      lat: z.number(),
      lng: z.number(),
      /** Menor preço do que foi buscado; null sem busca. */
      match: offerSchema.nullable(),
      /** Preço de cada item da lista; null se a loja não tem. */
      offers: z.array(offerSchema.nullable()),
    }),
  ),
  /** Lojas além do limite do mapa. */
  hidden: z.number(),
  /** Lojas sem posição conhecida. */
  unlocated: z.number(),
})
const travelSchema = z.object({ minutes: z.number(), km: z.number() })
const routeSchema = travelSchema.extend({
  line: z.array(z.tuple([z.number(), z.number()])),
})

export type MapStores = z.infer<typeof mapSchema>
export type Travel = z.infer<typeof travelSchema>
export type StoreRoute = z.infer<typeof routeSchema>

export const listMapStores = (
  userId: string,
  input: {
    query: string | null
    kind: ItemKind | null
    items: string[]
    origin: Point | null
    radiusKm: number
  },
) =>
  send(mapSchema, userPath(userId, 'stores'), {
    method: 'POST',
    body: input,
    timeoutMs: 15_000,
  })

/** Tempo por CNPJ. Fica de fora a loja sem caminho conhecido. */
export const travelTimes = (input: { origin: Point; cnpjs: string[] }) =>
  send(z.object({ stores: z.record(travelSchema) }), '/stores/travel', {
    method: 'POST',
    body: input,
    timeoutMs: 12_000,
  })

export const storeRoute = (input: { origin: Point; cnpj: string }) =>
  send(routeSchema, '/stores/route', {
    method: 'POST',
    body: input,
    timeoutMs: 12_000,
  })
