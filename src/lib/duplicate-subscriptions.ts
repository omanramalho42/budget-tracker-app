export type LiveSubscription = { id: string; status: string; startedAt: Date }

// `past_due` e `unpaid` ficam de fora: ali não houve pagamento em dobro.
const paying = new Set(['active', 'trialing'])

/**
 * Assinaturas pagas enquanto a conta já tinha outra em vigor. Fica a mais
 * antiga; as demais só existem por um erro.
 */
export function duplicateSubscriptions(subscriptions: LiveSubscription[]) {
  return subscriptions
    .filter(({ status }) => paying.has(status))
    .sort((a, b) => a.startedAt.getTime() - b.startedAt.getTime() || a.id.localeCompare(b.id))
    .slice(1)
    .map(({ id }) => id)
}

const ended = new Set(['canceled', 'incomplete', 'incomplete_expired'])

/** A conta tem uma assinatura na Stripe, mesmo com o pagamento atrasado. */
export function hasOpenSubscription(account: {
  stripeSubscriptionId: string | null
  subscriptionStatus: string | null
}) {
  return Boolean(
    account.stripeSubscriptionId && account.subscriptionStatus && !ended.has(account.subscriptionStatus),
  )
}
