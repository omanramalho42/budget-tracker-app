import assert from 'node:assert/strict'
import { test } from 'node:test'

import { newYearSeason, untilNewYear } from './new-year'

test('o tema vale só perto da virada, no dia do Brasil', () => {
  const at = (day: string) => newYearSeason(new Date(day))
  assert.equal(at('2026-12-20T02:00:00Z'), null)
  assert.equal(at('2026-12-20T04:00:00Z'), 2027)
  assert.equal(at('2027-01-01T01:00:00Z'), 2027)
  assert.equal(at('2027-01-03T12:00:00Z'), 2027)
  assert.equal(at('2027-01-04T12:00:00Z'), null)
})

test('conta até a meia-noite e depois para', () => {
  assert.deepEqual(untilNewYear(2027, new Date(2026, 11, 28, 22, 58, 57)), {
    days: 3,
    hours: 1,
    minutes: 1,
    seconds: 3,
  })
  assert.equal(untilNewYear(2027, new Date(2027, 0, 1)), null)
})
