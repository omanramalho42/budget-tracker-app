import assert from 'node:assert/strict'
import test from 'node:test'

import { nextRenewal, periodStart } from './credit-period'

test('os créditos renovam à meia-noite do dia 1º no Brasil', () => {
  // 23h59 de 31 de dezembro no Brasil já é janeiro em UTC
  const before = new Date('2027-01-01T02:59:00Z')
  assert.equal(periodStart(before).toISOString(), '2026-12-01T03:00:00.000Z')
  assert.equal(nextRenewal(before).toISOString(), '2027-01-01T03:00:00.000Z')
  const after = new Date('2027-01-01T03:00:00Z')
  assert.equal(periodStart(after).toISOString(), '2027-01-01T03:00:00.000Z')
  assert.equal(nextRenewal(after).toISOString(), '2027-02-01T03:00:00.000Z')
})
