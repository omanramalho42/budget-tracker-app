import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import test from 'node:test'

import { CARD_COLORS } from '../schema/account'
import { CARD_ART_NAMES, cardArtUrl, cardLook, contrast } from './card-styles'

test('as letras contrastam com qualquer cor escolhida', () => {
  const steps = [0, 51, 102, 119, 153, 204, 255]
  for (const r of steps)
    for (const g of steps)
      for (const b of steps) {
        const color =
          '#' + [r, g, b].map((c) => c.toString(16).padStart(2, '0')).join('')
        const solid = cardLook('cor', color)
        assert.ok(contrast(solid.ink, solid.base) >= 4.5, color)
        const classic = cardLook(null, color)
        assert.ok(contrast(classic.accent, classic.base) >= 3, color)
      }
})

test('cada arte existe e tem letras legíveis', () => {
  for (const art of CARD_ART_NAMES) {
    assert.ok(existsSync(`public${cardArtUrl(art)}`), art)
    const { ink, base } = cardLook(art, CARD_COLORS[0])
    assert.ok(contrast(ink, base) >= 4.5, art)
  }
})

test('estilo desconhecido ou cor inválida caem no clássico, sem quebrar', () => {
  assert.equal(cardLook('nao-existe', '#820ad1').kind, 'classic')
  assert.equal(cardLook('toString', '#820ad1').kind, 'classic')
  assert.equal(cardLook('cor', 'red').base, '#8b5cf6')
})
