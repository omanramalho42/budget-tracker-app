import assert from 'node:assert/strict'
import { test } from 'node:test'

import { nextStatuses } from './debtor-status'

test('a situação só anda para a frente', () => {
  assert.deepEqual(nextStatuses('sent'), { to: 'sent', from: ['sending'] })
  assert.deepEqual(nextStatuses('read'), {
    to: 'read',
    from: ['sending', 'sent', 'delivered'],
  })
})

test('falha não vale depois da entrega', () => {
  for (const status of ['failed', 'undelivered'])
    assert.deepEqual(nextStatuses(status), {
      to: 'failed',
      from: ['sending', 'sent'],
    })
})

test('ignora situações sem interesse', () => {
  for (const status of ['queued', 'sending', 'accepted', '', undefined])
    assert.equal(nextStatuses(status), null)
})
