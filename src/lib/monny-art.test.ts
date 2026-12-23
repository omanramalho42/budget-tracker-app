import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { test } from 'node:test'
import { monnyArt } from './monny-art'

const at = (date: string) => monnyArt(Date.parse(date))

test('o Monny de Natal some depois de 1º de janeiro', () => {
  assert.match(at('2026-12-25T12:00:00-03:00').body, /natal/)
  assert.match(at('2027-01-01T23:59:00-03:00').body, /natal/)
  assert.doesNotMatch(at('2027-01-02T00:00:00-03:00').body, /natal/)
})

test('todas as imagens do Monny existem', () => {
  for (const date of ['2026-12-25', '2027-02-01']) {
    const { body, face, moods } = at(date)
    for (const file of [body, face, ...Object.values(moods)])
      assert.ok(existsSync(`public${file}`), file)
  }
})
