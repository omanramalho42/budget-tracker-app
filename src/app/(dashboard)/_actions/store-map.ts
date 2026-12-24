'use server'

import { getTranslations } from 'next-intl/server'
import { requirePlanAccess } from '@/lib/billing-access'
import { currentUser } from '@clerk/nextjs/server'
import { z } from 'zod'

import { itemKinds } from '@/lib/item-kinds'
import { prisma } from '@/lib/prisma'
import * as stores from '@/services/microservice/stores'

async function getUserId() {
  const t = await getTranslations('StoreMapErrors')
  const user = await currentUser()
  if (!user) throw new Error(t('pleaseSignIn'))
  const userDb = await prisma.user.findUnique({
    where: { clerkUserId: user.id },
    select: { id: true },
  })
  if (!userDb) throw new Error('User not found')
  await requirePlanAccess(userDb.id)
  return userDb.id
}

const point = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
})
const mapSchema = z.object({
  query: z.string().trim().min(2).max(120).nullable(),
  kind: z.enum(itemKinds).nullable(),
  items: z.array(z.string().trim().min(2).max(120)).max(30),
  origin: point.nullable(),
  radiusKm: z.number().positive().max(200),
})
const cnpj = z.string().regex(/^[A-Z0-9]{12}\d{2}$/)
const travelSchema = z.object({
  origin: point,
  cnpjs: z.array(cnpj).min(1).max(99),
})
const routeSchema = z.object({ origin: point, cnpj })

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
