import assert from 'node:assert/strict'
import { test } from 'node:test'
import { intervals, paidCreditWindow, planPrice, plans } from './plan-catalog'

test('mantém o preço base quando ele cobre a margem e sobe os períodos deficitários', () => {
  const fees = 0.0469
  const target = 0.65
  const assumptions = { costPerCredit: 1, monthlyServiceCost: 100, targetMargin: target }
  const keys = ['PREMIUM', 'DELUXE'] as const
  for (const plan of keys) {
    for (const months of intervals) {
      const price = planPrice(plan, months, assumptions)
      const directCosts = 39 + months * (100 + plans[plan].credits)
      assert.ok(price >= plans[plan].prices[months])
      assert.ok((price * (1 - fees) - directCosts) / price >= target)
    }
  }
  assert.equal(planPrice('PREMIUM', 1, assumptions), 1499)
  assert.ok(planPrice('DELUXE', 12, assumptions) > plans.DELUXE.prices[12])
})

test('renova no aniversário mensal e recupera o dia original depois de fevereiro', () => {
  const anchor = new Date('2027-01-31T12:00:00Z')
  const before = paidCreditWindow(anchor, new Date('2027-02-28T11:59:59Z'))
  assert.equal(before.start.toISOString(), '2027-01-31T12:00:00.000Z')
  assert.equal(before.end.toISOString(), '2027-02-28T12:00:00.000Z')
  const after = paidCreditWindow(anchor, before.end)
  assert.equal(after.start.toISOString(), '2027-02-28T12:00:00.000Z')
  assert.equal(after.end.toISOString(), '2027-03-31T12:00:00.000Z')
})
