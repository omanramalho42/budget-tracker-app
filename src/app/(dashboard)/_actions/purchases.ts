'use server'

import { getTranslations } from 'next-intl/server'
import { redirect } from 'next/navigation'

import { sessionUserId } from '@/lib/assistant/session'
import { requirePlanAccess } from '@/lib/billing-access'
import {
  addOffer,
  approvePurchase,
  getPurchase,
  recentPurchases,
  rejectPurchase,
  setOffer,
  startPurchase,
} from '@/lib/services/purchase-agent'
import {
  AddOfferSchema,
  ApprovePurchaseSchema,
  PurchaseIdSchema,
  SetOfferSchema,
  StartPurchaseSchema,
  type AddOfferInput,
  type ApprovePurchaseInput,
  type SetOfferInput,
  type StartPurchaseInput,
} from '@/schema/purchase'

async function requireUserId() {
  const userId = await sessionUserId()
  if (!userId) redirect('/sign-in')
  return userId
}

export async function GetRecentPurchases() {
  return recentPurchases(await requireUserId())
}

export async function StartPurchase(form: StartPurchaseInput) {
  const { items, ...input } = StartPurchaseSchema.parse(form)
  const userId = await requireUserId()
  await requirePlanAccess(userId)
  const t = await getTranslations('Purchases')
  const list = items.join(', ')
  await startPurchase(
    userId,
    {
      ...input,
      title: list.length > 80 ? `${list.slice(0, 79).trimEnd()}…` : list,
      items: items.map((title) => ({ title })),
    },
    { question: t('startQuestion', { items: list }), answer: t('startAnswer') },
  )
}

export async function GetPurchase(id: string) {
  return getPurchase(await requireUserId(), PurchaseIdSchema.parse(id))
}

export async function SetPurchaseOffer(form: SetOfferInput) {
  const input = SetOfferSchema.parse(form)
  return setOffer(await requireUserId(), input)
}

export async function AddPurchaseOffer(form: AddOfferInput) {
  const input = AddOfferSchema.parse(form)
  return addOffer(await requireUserId(), input)
}

export async function ApprovePurchase(form: ApprovePurchaseInput) {
  const input = ApprovePurchaseSchema.parse(form)
  return approvePurchase(await requireUserId(), input)
}

export async function RejectPurchase(id: string) {
  return rejectPurchase(await requireUserId(), PurchaseIdSchema.parse(id))
}
