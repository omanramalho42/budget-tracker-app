import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { test } from 'node:test'
import { FIRE_LEVELS, MONEY_LEVELS } from './achievements'
import { monnyArt } from './monny-art'

const at = (date: string) => monnyArt(Date.parse(date))

test('o Monny de Natal some depois de 1º de janeiro', () => {
  assert.match(at('2026-12-25T12:00:00-03:00').body, /natal/)
  assert.match(at('2027-01-01T23:59:00-03:00').body, /natal/)
  assert.doesNotMatch(at('2027-01-02T00:00:00-03:00').body, /natal/)
})

test('todas as imagens do Monny existem', () => {
  for (const date of ['2026-12-25', '2027-02-01']) {
    const art = at(date)
    const files = [
      art.body,
      art.face,
      art.torch,
      art.blaze,
      art.trophy,
      ...Object.values(art.moods),
      ...Array.from({ length: FIRE_LEVELS + 1 }, (_, level) => art.fire(level)),
      ...MONEY_LEVELS.map(art.money),
    ]
    for (const file of files) assert.ok(existsSync(`public${file}`), file)
  }
})
