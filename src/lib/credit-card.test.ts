import assert from 'node:assert/strict'
import { test } from 'node:test'

import { limitUsage } from './credit-card'

test('gasto acima do limite aparece como valor negativo', () => {
  assert.deepEqual(limitUsage(-5234.61, 3000), {
    used: 5234.61,
    left: -2234.61,
  })
  assert.deepEqual(limitUsage(-1000.1, 3000), { used: 1000.1, left: 1999.9 })
})

test('saldo a favor não aumenta o limite', () => {
  assert.deepEqual(limitUsage(50, 3000), { used: 0, left: 3000 })
})
