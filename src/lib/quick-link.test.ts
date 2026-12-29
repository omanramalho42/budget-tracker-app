import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { test } from 'node:test'

import { landingRedirect } from './landing-redirect'
import {
  needsMain,
  quickPath,
  readQuickType,
  startingAccount,
} from './quick-link'

test('o link diz se é gasto ou entrada, e o gasto é o padrão', () => {
  for (const type of ['expanse', 'income'] as const) {
    const url = new URL(quickPath(type), 'https://app.example')
    assert.equal(url.pathname, '/rapido')
    assert.equal(readQuickType(url.searchParams.get('nova')), type)
  }
  assert.equal(readQuickType(undefined), 'expanse')
  assert.equal(readQuickType(['entrada']), 'expanse')
})

test('sem estar na conta, o pedido continua depois do login', () => {
  const landing = landingRedirect(
    'GET',
    new URL(quickPath('expanse'), 'https://app.example'),
  )
  assert.equal(landing?.searchParams.get('redirect_url'), '/rapido?nova=gasto')
})

test('a conta principal vem marcada, e sem ela a pessoa escolhe', () => {
  const a = { id: 'a', isDefault: false }
  const b = { id: 'b', isDefault: true }
  assert.equal(startingAccount([a, b]), 'b')
  assert.equal(startingAccount([a]), 'a')
  assert.equal(startingAccount([a, { ...a, id: 'c' }]), null)
  assert.equal(startingAccount([]), null)
  assert.equal(needsMain([a]), true)
  assert.equal(needsMain([a, b]), false)
  assert.equal(needsMain([]), false)
})

test('as ilustrações dos guias existem', () => {
  for (const art of [
    'atalho-link',
    'abrir-direto',
    'instalar',
    'liberar',
    'toque-iphone',
    'toque-pixel',
    'toque-android',
  ])
    assert.ok(existsSync(`public/monny/passos/${art}.webp`), art)
})
