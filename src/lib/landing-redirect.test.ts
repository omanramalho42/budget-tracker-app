import assert from 'node:assert/strict'
import test from 'node:test'

import { authDestination } from '../app/(auth)/auth-destination'
import { landingRedirect } from './landing-redirect'

const to = (path: string, method = 'GET') =>
  landingRedirect(method, new URL(path, 'https://exemplo.test'))

test('páginas do app levam à landing e guardam o destino', () => {
  for (const path of ['/manage', '/transactions?from=2026-12-01&type=income']) {
    const landing = to(path)
    assert.equal(landing?.pathname, '/')
    assert.equal(
      authDestination(Object.fromEntries(landing!.searchParams)),
      path,
    )
  }
  assert.equal(
    to('/manage?_rsc=abc')?.searchParams.get('redirect_url'),
    '/manage',
  )
})

test('os planos abrem na parte de preços', () => {
  assert.equal(to('/planos')?.hash, '#precos')
  assert.equal(to('/manage')?.hash, '')
})

test('API, server actions e autorização de apps não vão para a landing', () => {
  assert.equal(to('/api/accounts'), null)
  assert.equal(to('/manage', 'POST'), null)
  assert.equal(to('/oauth/authorize?client_id=x'), null)
})
