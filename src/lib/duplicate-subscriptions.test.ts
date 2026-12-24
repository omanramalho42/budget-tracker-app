import assert from 'node:assert/strict'
import test from 'node:test'

import { duplicateSubscriptions, hasOpenSubscription } from './duplicate-subscriptions'

const subscription = (id: string, day: number, status = 'active') => ({
  id, status, startedAt: new Date(Date.UTC(2026, 11, day)),
})

test('uma assinatura só nunca é duplicada', () => {
  assert.deepEqual(duplicateSubscriptions([subscription('a', 1)]), [])
  assert.deepEqual(duplicateSubscriptions([]), [])
})

test('mantém a mais antiga e marca as outras, em qualquer ordem', () => {
  assert.deepEqual(
    duplicateSubscriptions([subscription('c', 3), subscription('a', 1), subscription('b', 2)]),
    ['b', 'c'],
  )
})

test('assinar de novo depois de cancelar ou com a anterior sem pagar não é cobrança dupla', () => {
  assert.deepEqual(duplicateSubscriptions([subscription('a', 1, 'canceled'), subscription('b', 2)]), [])
  assert.deepEqual(duplicateSubscriptions([subscription('a', 1, 'past_due'), subscription('b', 2)]), [])
})

test('pagamento atrasado ainda conta como assinatura aberta', () => {
  const open = (subscriptionStatus: string | null, stripeSubscriptionId: string | null = 'sub') =>
    hasOpenSubscription({ subscriptionStatus, stripeSubscriptionId })
  assert.equal(open('active'), true)
  assert.equal(open('past_due'), true)
  assert.equal(open('canceled'), false)
  assert.equal(open(null, null), false)
})
