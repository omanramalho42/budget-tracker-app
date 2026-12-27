'use server'

import { redirect } from 'next/navigation'

import { sessionUserId } from '@/lib/assistant/session'
import {
  addOffer,
  approvePurchase,
  getPurchase,
  rejectPurchase,
  setOffer,
} from '@/lib/services/purchase-agent'
import {
  AddOfferSchema,
  ApprovePurchaseSchema,
  PurchaseIdSchema,
  SetOfferSchema,
  type AddOfferInput,
  type ApprovePurchaseInput,
  type SetOfferInput,
} from '@/schema/purchase'

async function requireUserId() {
  const userId = await sessionUserId()
  if (!userId) redirect('/sign-in')
  return userId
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
