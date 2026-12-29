import assert from 'node:assert/strict'
import { test } from 'node:test'

import { returnedItems, takeItemsSchema } from './item-share'

const state = { status: 'pending', applied: [], senderTook: false, count: 3 }

test('volta para quem enviou só o que a outra pessoa não aceitou', () => {
  assert.deepEqual(returnedItems(state), [])
  assert.deepEqual(returnedItems({ ...state, status: 'declined' }), [0, 1, 2])
  const partial = { ...state, status: 'applied', applied: [1] }
  assert.deepEqual(returnedItems(partial), [0, 2])
  assert.deepEqual(returnedItems({ ...partial, applied: [0, 1, 2] }), [])
  assert.deepEqual(returnedItems({ ...partial, senderTook: true }), [])
})

test('o mesmo item não pode ser aplicado duas vezes no mesmo pedido', () => {
  const id = 'e3c3f9a0-5a0a-4a51-9f0e-0a4b8c1f2d11'
  const pick = { index: 0, category: null }
  const input = { id, accountId: null, picks: [pick] }
  assert.ok(takeItemsSchema.safeParse(input).success)
  assert.equal(
    takeItemsSchema.safeParse({ ...input, picks: [pick, pick] }).success,
    false,
  )
})
