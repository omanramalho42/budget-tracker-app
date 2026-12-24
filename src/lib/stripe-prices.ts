import type Stripe from 'stripe'
import { intervals, type BillingInterval } from '@/lib/plan-catalog'

/** Valor cobrado, em centavos, e o preço da Stripe de onde ele veio. */
export type PlanOffer = { amount: number; priceId?: string }
export type PlanOffers = Partial<Record<BillingInterval, PlanOffer>>

/**
 * Um preço da Stripe nunca muda de valor: alterar cria outro, com outro id. Por
 * isso vale o mais novo entre os ativos de cada período.
 */
export function currentOffers(prices: Stripe.Price[]) {
  const offers: PlanOffers = {}
  const newestFirst = [...prices].sort((a, b) => b.created - a.created)
  for (const { active, currency, id, recurring, transform_quantity, unit_amount } of newestFirst) {
    if (!active || currency !== 'brl' || !unit_amount || transform_quantity || recurring?.usage_type !== 'licensed') continue
    const unit = recurring.interval === 'year' ? 12 : recurring.interval === 'month' ? 1 : 0
    const months = intervals.find((value) => value === unit * recurring.interval_count)
    if (months) offers[months] ??= { amount: unit_amount, priceId: id }
  }
  return offers
}
