import assert from 'node:assert/strict'
import { test } from 'node:test'

import { billSchema, usernameSchema } from './social'

test('o @ aceita só o que cabe num nome de usuário', () => {
  assert.equal(usernameSchema.parse(' @Ana.Lima '), 'ana.lima')
  for (const value of [
    'ab',
    '.ana',
    'ana.',
    'ana lima',
    'joão',
    'a'.repeat(21),
  ])
    assert.equal(usernameSchema.safeParse(value).success, false, value)
})

test('as partes não podem passar do total', () => {
  const bill = {
    title: 'Pizza',
    totalCents: 1000,
    date: '2026-12-28',
    record: false,
    people: [{ name: 'Ana', cents: 600 }],
  }
  assert.ok(billSchema.safeParse(bill).success)
  const more = [...bill.people, { name: 'Bia', cents: 401 }]
  assert.equal(billSchema.safeParse({ ...bill, people: more }).success, false)
})
