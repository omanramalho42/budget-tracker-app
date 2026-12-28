import assert from 'node:assert/strict'
import { test } from 'node:test'

import { addMonths, firstAsk, isAsking, monthlySaving, wishDay } from './wishes'

const today = '2026-12-28'

test('o dia da compra segue a escolha da pessoa', () => {
  assert.equal(wishDay('today', today), today)
  assert.equal(wishDay('week', today), '2027-01-04')
  assert.equal(wishDay('month', today), '2027-01-28')
  assert.equal(wishDay('someday', today), null)
  assert.equal(addMonths('2026-08-31', 6), '2027-02-28')
})

test('a primeira pergunta não vem cedo nem demora mais de um mês', () => {
  assert.equal(firstAsk(today, today), '2026-12-31')
  assert.equal(firstAsk('2027-01-10', today), '2027-01-10')
  assert.equal(firstAsk('2027-06-28', today), '2027-01-27')
  assert.equal(firstAsk(null, today), '2027-01-27')
})

test('divide o preço pelos meses que faltam', () => {
  assert.equal(monthlySaving(300, '2027-03-28', today), 100)
  assert.equal(monthlySaving(100, '2027-01-04', today), 100)
  assert.equal(monthlySaving(300, today, today), null)
})

test('a pergunta some quando é respondida, silenciada ou antiga', () => {
  const now = Date.parse('2026-12-28T12:00:00Z')
  const wish = { status: 'wanted', remind: true, askedAt: new Date(now - 1) }
  assert.equal(isAsking(wish, now), true)
  assert.equal(isAsking({ ...wish, status: 'bought' }, now), false)
  assert.equal(isAsking({ ...wish, remind: false }, now), false)
  assert.equal(isAsking({ ...wish, askedAt: null }, now), false)
  assert.equal(isAsking({ ...wish, askedAt: new Date(0) }, now), false)
})
