'use server'

import { getTranslations } from 'next-intl/server'
import { requirePlanAccess, spendCredits } from '@/lib/billing-access'
import { featureCredits } from '@/lib/plan-catalog'
import { currentUser } from '@clerk/nextjs/server'
import { z } from 'zod'

import { recordPriceSearch } from '@/lib/company-search'
import { itemKinds } from '@/lib/item-kinds'
import { itemSizeInput, itemUnits } from '@/lib/item-measures'
import { prisma } from '@/lib/prisma'
import {
  locateStores,
  requestPriceSync,
  syncSharedPrices,
} from '@/lib/shared-prices'
import * as prices from '@/services/microservice/prices'
import { microserviceEnabled } from '@/services/microservice/request'

async function getUserId() {
  const t = await getTranslations('SharedPricesErrors')
  const user = await currentUser()
  if (!user) throw new Error(t('pleaseSignIn'))
  const userDb = await prisma.user.findUnique({
    where: { clerkUserId: user.id },
    select: { id: true },
  })
  if (!userDb) throw new Error('User not found')
  return userDb.id
}

const origin = z
  .object({
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
  })
  .nullable()
const radiusKm = z.number().positive().max(200)
const searchSchema = z.object({
  query: z.string().trim().min(2).max(120),
  origin,
  radiusKm,
  kind: z.enum(itemKinds).nullable(),
})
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

const itemMeasureInput = z.object({
  itemId: z.string().uuid(),
  unit: z.enum(itemUnits),
  size: itemSizeInput,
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
  await requirePlanAccess(userId)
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
  if (allowed) await requirePlanAccess(userId)
  await prices.setPriceConsent(userId, allowed)
  if (!allowed) return 'off'
  return OpenSharedPrices()
}

export async function SearchSharedPrices(input: z.infer<typeof searchSchema>) {
  const userId = await getUserId()
  const search = searchSchema.parse(input)
  await spendCredits(userId, featureCredits.savings)
  const record = { userId, kind: 'search' as const, asked: 1 }
  try {
    const result = await prices.searchSharedPrices(userId, search)
    const [best] = result.results
    await recordPriceSearch({
      ...record,
      failed: false,
      matched: best ? 1 : 0,
      pairs: [{ asked: search.query, matched: best?.product ?? null }],
    })
    return result
  } catch (error) {
    await recordPriceSearch({ ...record, failed: true, matched: 0, pairs: [] })
    throw error
  }
}

/** Mudar um item também conta como editar a transação dele. */
const markEdited = (userId: string, itemId: string) =>
  prisma.transaction.updateMany({
    where: { userId, items: { some: { id: itemId } } },
    data: { updatedAt: new Date() },
  })

/** Corrige o tipo de um item já registrado. */
export async function SetItemKind(input: z.infer<typeof itemKindInput>) {
  const t = await getTranslations('SharedPricesErrors')
  const { itemId, kind } = itemKindInput.parse(input)
  const userId = await getUserId()
  const { count } = await prisma.transactionItem.updateMany({
    where: { id: itemId, transaction: { userId } },
    // o detalhe só faz sentido em serviços
    data: { kind, ...(kind !== 'service' && { detail: null }) },
  })
  if (!count) throw new Error(t('itemNotFound'))
  await markEdited(userId, itemId)
  await requestPriceSync(userId)
}

/** Corrige a unidade ou o tamanho da embalagem de um item já registrado. */
export async function SetItemMeasure(input: z.infer<typeof itemMeasureInput>) {
  const t = await getTranslations('SharedPricesErrors')
  const { itemId, unit, size } = itemMeasureInput.parse(input)
  const userId = await getUserId()
  const { count } = await prisma.transactionItem.updateMany({
    where: { id: itemId, transaction: { userId } },
    // pesado ou por litro não tem embalagem
    data: { unit, size: unit === 'un' ? size : null },
  })
  if (!count) throw new Error(t('itemNotFound'))
  await markEdited(userId, itemId)
  await requestPriceSync(userId)
}

export async function PlanPurchase(input: z.infer<typeof basketSchema>) {
  const userId = await getUserId()
  const basket = basketSchema.parse(input)
  await spendCredits(userId, featureCredits.savings)
  const record = {
    userId,
    kind: 'basket' as const,
    asked: basket.items.length,
  }
  try {
    const result = await prices.planPurchase(userId, basket)
    // um produto conta como encontrado se qualquer um dos planos o inclui
    const products = new Map(
      [...result.single, result.split, result.usual]
        .flatMap((plan) => plan?.stops ?? [])
        .flatMap((stop) => stop.items)
        .map(({ index, offer }) => [index, offer.product]),
    )
    await recordPriceSearch({
      ...record,
      failed: false,
      matched: products.size,
      pairs: basket.items.map(({ name }, index) => ({
        asked: name,
        matched: products.get(index) ?? null,
      })),
    })
    return result
  } catch (error) {
    await recordPriceSearch({ ...record, failed: true, matched: 0, pairs: [] })
    throw error
  }
}
