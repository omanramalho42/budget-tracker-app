'use server'

import { z } from 'zod'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { getNotificationUserId } from '@/lib/notifications'
import { ownedPlan } from '@/lib/billing-access'
import { getCredits } from '@/lib/assistant/credits'
import { allOffers, stripeReady } from '@/lib/plan-offers'
import { quizOfferEnd } from '@/lib/quiz-offer'
import { SetSharedPrices } from '../_actions/shared-prices'
import { cancelPlan, openBillingPortal, openCheckout } from '@/lib/stripe-billing'

export async function startSubscription(form: FormData) {
  const userId = await getNotificationUserId()
  if (!userId) redirect('/sign-in?redirect_url=/planos')
  const plan = z.enum(['PREMIUM', 'DELUXE']).parse(form.get('plan'))
  const interval = z.enum(['1', '3', '12']).parse(form.get('months'))
  const months = interval === '1' ? 1 : interval === '3' ? 3 : 12
  let destination: string
  try {
    destination = await openCheckout(userId, plan, months, await quizOfferEnd(userId))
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

/** Devolve false se o direito ao reembolso mudou enquanto a tela estava aberta. */
export async function cancelSubscription(refund: boolean) {
  const userId = await getNotificationUserId()
  if (!userId) redirect('/sign-in')
  const done = await cancelPlan(userId, z.boolean().parse(refund))
  revalidatePath('/configuracoes')
  revalidatePath('/planos')
  return done
}

/** Sem plano o Economizar não abre, mas a autorização ainda pode ser retirada. */
export async function stopSharingPrices() {
  await SetSharedPrices(false)
  revalidatePath('/planos')
}

/** O que o aviso de planos mostra: saldo, assinatura atual e preços da Stripe. */
export async function GetPlansOverview() {
  const userId = await getNotificationUserId()
  if (!userId) redirect('/sign-in')
  const [credits, owned, offers, offerEnd] = await Promise.all([
    getCredits(userId),
    ownedPlan(userId),
    allOffers(),
    quizOfferEnd(userId),
  ])
  return { credits, owned, offers, offerEnd, stripeReady: stripeReady() }
}
