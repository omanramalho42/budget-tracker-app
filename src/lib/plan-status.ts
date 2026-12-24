import 'server-only'
import { unstable_cache } from 'next/cache'

import { loadBillingAccount } from '@/lib/billing-access'
import type { PaidPlan } from '@/lib/plan-catalog'
import type { PlanOffers } from '@/lib/stripe-prices'
import { planOffers, reconcileStripeCustomer } from '@/lib/stripe-billing'
import { subscriptionState, type PlanStatus } from '@/lib/subscription-state'

export type Offers = Record<PaidPlan, PlanOffers>

export const stripeReady = () =>
  Boolean(
    process.env.STRIPE_SECRET_KEY &&
    process.env.STRIPE_BILLING_APP_URL &&
    process.env.STRIPE_WEBHOOK_SECRET,
  )

/** Sem preço, o plano aparece sem botão de assinar em vez de derrubar a tela. */
async function loadOffers(plan: PaidPlan) {
  try {
    return await planOffers(plan)
  } catch (error) {
    console.error('Preços da Stripe indisponíveis', plan, error)
    return {}
  }
}

export async function allOffers(): Promise<Offers> {
  const [PREMIUM, DELUXE] = await Promise.all([
    loadOffers('PREMIUM'),
    loadOffers('DELUXE'),
  ])
  return { PREMIUM, DELUXE }
}

const cachedOffers = unstable_cache(
  async () => ({
    // lança em caso de erro, para uma falha não ficar guardada
    PREMIUM: await planOffers('PREMIUM'),
    DELUXE: await planOffers('DELUXE'),
  }),
  ['landing-plan-offers'],
  { revalidate: 300 },
)

/** Preços da página pública, que não pode consultar a Stripe a cada visita. */
export async function publicOffers(): Promise<Offers> {
  try {
    return await cachedOffers()
  } catch (error) {
    console.error('Preços da Stripe indisponíveis', error)
    return { PREMIUM: {}, DELUXE: {} }
  }
}

/**
 * Situação da assinatura antes de oferecer um plano. Se o banco não mostra uma
 * assinatura ativa, confere na Stripe: um aviso perdido não pode levar quem já
 * paga a pagar de novo.
 */
export async function planStatus(userId: string): Promise<PlanStatus> {
  let account = await loadBillingAccount(userId)
  if (account.stripeCustomerId && subscriptionState(account) !== 'active') {
    try {
      await reconcileStripeCustomer(account.stripeCustomerId)
      account = await loadBillingAccount(userId)
    } catch (error) {
      // o checkout confere outra vez antes de cobrar
      console.error('Assinatura não conferida na Stripe', error)
    }
  }
  const state = subscriptionState(account)
  return {
    state,
    plan: state === 'none' ? null : account.plan,
    paidThrough: account.paidThrough?.toISOString() ?? null,
  }
}
