import assert from 'node:assert/strict'
import test from 'node:test'

import { vapidSubject } from './vapid-subject'

test('o contato do push sai no formato aceito', () => {
  for (const saved of [
    'mailto:oi@exemplo.com',
    'malito:oi@exemplo.com',
    'oi@exemplo.com',
    ' "mailto: oi@exemplo.com" ',
  ])
    assert.equal(vapidSubject(saved), 'mailto:oi@exemplo.com')
  assert.equal(vapidSubject('https://exemplo.com/@oi'), 'https://exemplo.com/@oi')
})
