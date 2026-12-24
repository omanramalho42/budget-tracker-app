import type { PaidPlan } from '@/lib/plan-catalog'

type Account = {
  stripeSubscriptionId: string | null
  subscriptionStatus: string | null
}

/**
 * `none` pode assinar. `active` já paga. `pending` tem uma assinatura que ainda
 * cobra (pagamento atrasado, pausada): precisa ser regularizada, não refeita.
 */
export type SubscriptionState = 'none' | 'active' | 'pending'

const ENDED = ['canceled', 'incomplete_expired']

export function subscriptionState(account: Account): SubscriptionState {
  const { stripeSubscriptionId, subscriptionStatus } = account
  if (!stripeSubscriptionId || !subscriptionStatus) return 'none'
  if (ENDED.includes(subscriptionStatus)) return 'none'
  return subscriptionStatus === 'active' || subscriptionStatus === 'trialing'
    ? 'active'
    : 'pending'
}

/**
 * Segunda trava contra cobrança em dobro, para o caso de a Stripe não listar a
 * assinatura: o período que o banco diz estar pago nunca é vendido de novo.
 */
export function alreadyPaid(
  account: Account & { paidThrough: Date | null },
  now = new Date(),
) {
  return (
    subscriptionState(account) !== 'none' &&
    account.paidThrough !== null &&
    account.paidThrough > now
  )
}

/** Status que ainda geram cobrança. Duas dessas na mesma conta é um erro. */
export const BILLING_STATUSES = ['active', 'trialing', 'past_due', 'unpaid']

export type PlanStatus = {
  state: SubscriptionState
  plan: PaidPlan | null
  /** Quando o período pago termina. */
  paidThrough: string | null
}
