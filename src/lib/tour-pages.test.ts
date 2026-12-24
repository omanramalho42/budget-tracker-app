import assert from 'node:assert/strict'
import test from 'node:test'
import { tourDefinition } from './tour-definitions'
import { TOUR_PAGE_IDS, tourPageForPath } from './tour-pages'

test('cada página autenticada tem um guia com etapas em todos os idiomas', () => {
  for (const page of TOUR_PAGE_IDS) {
    for (const language of ['pt', 'en', 'es'] as const) {
      const guide = tourDefinition(page, language)
      assert.ok(guide.intro)
      assert.ok(guide.steps.length > 0)
      assert.ok(guide.steps.every((step) => step.target && step.title && step.content))
    }
  }
})

test('rotas aninhadas usam o guia correto, sem mostrar guia no acesso público', () => {
  assert.equal(tourPageForPath('/assistente/conversa'), 'chat')
  assert.equal(tourPageForPath('/wizard/diagnostico'), 'diagnosis')
  assert.equal(tourPageForPath('/'), 'home')
  assert.equal(tourPageForPath('/inicio'), null)
  assert.equal(tourPageForPath('/sign-in'), null)
})
