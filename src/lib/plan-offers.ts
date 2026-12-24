import 'server-only'
import { unstable_cache } from 'next/cache'

import { planOffers } from '@/lib/stripe-billing'
import type { PaidPlan } from '@/lib/plan-catalog'
import type { PlanOffers } from '@/lib/stripe-prices'

export type Offers = Record<PaidPlan, PlanOffers>

async function load(plan: PaidPlan): Promise<PlanOffers> {
  try {
    return await planOffers(plan)
  } catch (error) {
    console.error('Preços da Stripe indisponíveis', plan, error)
    return {}
  }
}

/** Preços à venda dos dois planos. Um plano fica vazio se a Stripe falhar. */
export async function allOffers(): Promise<Offers> {
  const [PREMIUM, DELUXE] = await Promise.all([load('PREMIUM'), load('DELUXE')])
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

/** A Stripe está configurada neste ambiente. */
export const stripeReady = () =>
  Boolean(
    process.env.STRIPE_SECRET_KEY &&
    process.env.STRIPE_BILLING_APP_URL &&
    process.env.STRIPE_WEBHOOK_SECRET,
  )
