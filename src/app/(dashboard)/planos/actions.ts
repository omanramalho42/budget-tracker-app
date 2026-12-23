'use server'

import { z } from 'zod'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { getNotificationUserId } from '@/lib/notifications'
import { SetSharedPrices } from '../_actions/shared-prices'
import { openBillingPortal, openCheckout } from '@/lib/stripe-billing'

export async function startSubscription(form: FormData) {
  const userId = await getNotificationUserId()
  if (!userId) redirect('/sign-in')
  const plan = z.enum(['PREMIUM', 'DELUXE']).parse(form.get('plan'))
  const interval = z.enum(['1', '3', '12']).parse(form.get('months'))
  const months = interval === '1' ? 1 : interval === '3' ? 3 : 12
  let destination: string
  try {
    destination = await openCheckout(userId, plan, months)
  } catch {
    redirect('/planos?pagamento=erro')
  }
  redirect(destination)
}

export async function manageSubscription() {
  const userId = await getNotificationUserId()
  if (!userId) redirect('/sign-in')
  let destination: string
  try {
    destination = await openBillingPortal(userId)
  } catch {
    redirect('/planos?pagamento=erro')
  }
  redirect(destination)
}

/** Sem plano o Economizar não abre, mas a autorização ainda pode ser retirada. */
export async function stopSharingPrices() {
  await SetSharedPrices(false)
  revalidatePath('/planos')
}
