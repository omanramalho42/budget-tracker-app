import assert from 'node:assert/strict'
import { test } from 'node:test'

import { installmentsFor, planInstallments } from './installments'

test('divide o valor em parcelas que cobrem o total', () => {
  const plan = planInstallments(1932, 12, '2026-12-29')
  assert.equal(plan.monthly, 161)
  // dezembro já conta como a primeira
  assert.equal(plan.endDay, '2027-11-30')
  const uneven = planInstallments(100, 3, '2026-12-29')
  assert.equal(uneven.monthly, 33.34)
  assert.ok(uneven.monthly * 3 >= 100)
})

test('uma vez termina neste mês, e a semana nunca é zero', () => {
  const plan = planInstallments(100, 1, '2026-12-31')
  assert.equal(plan.endDay, '2026-12-31')
  assert.equal(plan.weekly, 100)
})

test('acha em quantas vezes se chega guardando um valor', () => {
  assert.equal(installmentsFor(1932, 200), 10)
  assert.equal(installmentsFor(1932, 5000), 1)
  assert.equal(installmentsFor(1932, 0), null)
  assert.equal(installmentsFor(1_000_000, 1), null)
})
