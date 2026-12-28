import assert from 'node:assert/strict'
import { test } from 'node:test'

import { publicUrl } from './app-url'

test('link de mensagem nunca é o do túnel', () => {
  const previous = process.env.APP_URL
  for (const base of [
    'https://abc-12.ngrok-free.app',
    'https://abc.ngrok-free.dev',
    'http://localhost:3001',
  ]) {
    process.env.APP_URL = base
    assert.equal(publicUrl('/planos'), 'https://www.budget-tracker.com.br/planos')
  }
  process.env.APP_URL = 'https://budget-tracker.com.br'
  assert.equal(publicUrl('/planos'), 'https://budget-tracker.com.br/planos')
  if (previous === undefined) delete process.env.APP_URL
  else process.env.APP_URL = previous
})
