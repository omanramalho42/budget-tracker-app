import assert from 'node:assert/strict'
import { test } from 'node:test'

import { landingRedirect } from './landing-redirect'
import { quickPath, readQuickLink } from './quick-link'

const base = 'https://app.example'

test('o link abre o cadastro e sai do endereço', () => {
  assert.deepEqual(readQuickLink(base + quickPath('expanse')), {
    action: 'expanse',
    path: '/transactions',
  })
  assert.deepEqual(readQuickLink(`${base}/?nova=entrada&a=1#b`), {
    action: 'income',
    path: '/?a=1#b',
  })
  assert.equal(readQuickLink(`${base}/transactions?nova=outra`), null)
  assert.equal(readQuickLink(`${base}/transactions`), null)
})

test('sem estar na conta, o pedido continua depois do login', () => {
  const landing = landingRedirect('GET', new URL(base + quickPath('expanse')))
  assert.equal(
    landing?.searchParams.get('redirect_url'),
    '/transactions?nova=gasto',
  )
})
