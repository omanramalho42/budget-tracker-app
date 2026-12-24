import assert from 'node:assert/strict'
import test from 'node:test'

import { alreadyPaid, subscriptionState } from './subscription-state'

const account = (
  subscriptionStatus: string | null,
  id: string | null = 'sub_1',
) => ({
  stripeSubscriptionId: id,
  subscriptionStatus,
})

test('só quem não tem assinatura em aberto pode assinar', () => {
  assert.equal(subscriptionState(account(null, null)), 'none')
  assert.equal(subscriptionState(account('canceled')), 'none')
  assert.equal(subscriptionState(account('incomplete_expired')), 'none')
  assert.equal(subscriptionState(account('active')), 'active')
  for (const status of ['past_due', 'unpaid', 'paused'])
    assert.equal(subscriptionState(account(status)), 'pending')
})

test('período já pago não é vendido de novo', () => {
  const now = new Date('2026-12-24T12:00:00Z')
  const later = new Date('2027-01-24T12:00:00Z')
  const before = new Date('2026-12-01T12:00:00Z')
  assert.equal(
    alreadyPaid({ ...account('active'), paidThrough: later }, now),
    true,
  )
  assert.equal(
    alreadyPaid({ ...account('past_due'), paidThrough: later }, now),
    true,
  )
  // reembolsada ou encerrada: pode assinar outra vez
  assert.equal(
    alreadyPaid({ ...account('canceled'), paidThrough: later }, now),
    false,
  )
  // um registro velho não prende a conta para sempre
  assert.equal(
    alreadyPaid({ ...account('active'), paidThrough: before }, now),
    false,
  )
  assert.equal(
    alreadyPaid({ ...account('active'), paidThrough: null }, now),
    false,
  )
})
