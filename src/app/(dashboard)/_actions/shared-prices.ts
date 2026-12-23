'use server'

import { currentUser } from '@clerk/nextjs/server'
import { z } from 'zod'

import { itemKinds } from '@/lib/item-kinds'
import { prisma } from '@/lib/prisma'
import {
  locateStores,
  requestPriceSync,
  syncSharedPrices,
} from '@/lib/shared-prices'
import * as prices from '@/services/microservice/prices'
import * as stores from '@/services/microservice/stores'
import { microserviceEnabled } from '@/services/microservice/request'

async function getUserId() {
  const user = await currentUser()
  if (!user) throw new Error('Faça login')
  const userDb = await prisma.user.findUnique({
    where: { clerkUserId: user.id },
    select: { id: true },
  })
  if (!userDb) throw new Error('User not found')
  return userDb.id
}

const point = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
})
const origin = point.nullable()
const radiusKm = z.number().positive().max(200)
const searchSchema = z.object({
  query: z.string().trim().min(2).max(120),
  origin,
  radiusKm,
  kind: z.enum(itemKinds).nullable(),
})
const mapSchema = z.object({
  query: z.string().trim().min(2).max(120).nullable(),
  kind: z.enum(itemKinds).nullable(),
  items: z.array(z.string().trim().min(2).max(120)).max(30),
  origin,
  radiusKm,
})
const cnpj = z.string().regex(/^[A-Z0-9]{12}\d{2}$/)
const travelSchema = z.object({
  origin: point,
  cnpjs: z.array(cnpj).min(1).max(99),
})
const routeSchema = z.object({ origin: point, cnpj })
const basketSchema = z.object({
  items: z
    .array(
      z.object({
        name: z.string().trim().min(2).max(120),
        quantity: z.number().positive().max(1000),
      }),
    )
    .min(1)
    .max(30),
  origin,
  radiusKm,
  kmPerLiter: z.number().min(2).max(60),
  fuel: z.enum(['gasolina', 'etanol', 'diesel']),
  fuelPriceCents: z.number().int().min(100).max(2000).nullable(),
})

const itemKindInput = z.object({
  itemId: z.string().uuid(),
  kind: z.enum(itemKinds),
})

export type SharedPricesStatus = 'unavailable' | 'off' | 'on'

async function refresh(userId: string) {
  await syncSharedPrices(userId)
  await requestPriceSync(userId)
  // sem o Inngest local, localiza as lojas em segundo plano
  if (
    process.env.NODE_ENV === 'development' &&
    !process.env.INNGEST_EVENT_KEY &&
    !process.env.INNGEST_DEV
  )
    locateStores().catch(() => console.error('Falha ao localizar lojas'))
}

/** Ao abrir a tela, também envia as compras mais recentes. */
export async function OpenSharedPrices(): Promise<SharedPricesStatus> {
  const userId = await getUserId()
  if (!microserviceEnabled()) return 'unavailable'
  const { enabled } = await prices.getPriceConsent(userId)
  if (!enabled) return 'off'
  try {
    await refresh(userId)
  } catch {
    // os preços já enviados continuam valendo
    console.error('Falha ao enviar os preços compartilhados')
  }
  return 'on'
}

export async function SetSharedPrices(
  enabled: boolean,
): Promise<SharedPricesStatus> {
  const userId = await getUserId()
  const allowed = z.boolean().parse(enabled)
  await prices.setPriceConsent(userId, allowed)
  if (!allowed) return 'off'
  return OpenSharedPrices()
}

export async function SearchSharedPrices(input: z.infer<typeof searchSchema>) {
  return prices.searchSharedPrices(await getUserId(), searchSchema.parse(input))
}

/** Corrige o tipo de um item já registrado. */
export async function SetItemKind(input: z.infer<typeof itemKindInput>) {
  const { itemId, kind } = itemKindInput.parse(input)
  const userId = await getUserId()
  const { count } = await prisma.transactionItem.updateMany({
    where: { id: itemId, transaction: { userId } },
    // o detalhe só faz sentido em serviços
    data: { kind, ...(kind !== 'service' && { detail: null }) },
  })
  if (!count) throw new Error('Item não encontrado')
  await requestPriceSync(userId)
}

export async function PlanPurchase(input: z.infer<typeof basketSchema>) {
  return prices.planPurchase(await getUserId(), basketSchema.parse(input))
}

/** Lojas do mapa, com o preço de cada item da lista. */
export async function ListMapStores(input: z.infer<typeof mapSchema>) {
  return stores.listMapStores(await getUserId(), mapSchema.parse(input))
}

/** Tempo de carro até cada loja. */
export async function StoreTravelTimes(input: z.infer<typeof travelSchema>) {
  await getUserId()
  return stores.travelTimes(travelSchema.parse(input))
}

export async function StoreRoute(input: z.infer<typeof routeSchema>) {
  await getUserId()
  return stores.storeRoute(routeSchema.parse(input))
}
