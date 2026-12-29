import assert from 'node:assert/strict'
import { test } from 'node:test'

import { openBalances, openTotals, splitEqually } from './bill-split'

test('as partes iguais sempre somam o total, com no máximo 1 centavo a mais', () => {
  assert.deepEqual(splitEqually(10000, 3), [3334, 3333, 3333])
  for (const total of [1, 99, 10001, 123457])
    for (const people of [1, 2, 3, 7, 11]) {
      const parts = splitEqually(total, people)
      assert.equal(
        parts.reduce((sum, part) => sum + part, 0),
        total,
      )
      assert.ok(Math.max(...parts) - Math.min(...parts) <= 1)
    }
})

const share = (personId: string | null, cents: number, status = 'pending') => ({
  personId,
  cents,
  status,
})
const bills = [
  {
    mine: true,
    currency: 'BRL',
    owner: { id: 'eu' },
    shares: [
      share('ana', 1000),
      share('ana2', 500, 'settled'),
      share(null, 300, 'claimed'),
      share('bia', 700, 'declined'),
    ],
  },
  {
    mine: false,
    currency: 'BRL',
    owner: { id: 'ana' },
    shares: [share('eu', 400), share('bia', 900)],
  },
  {
    mine: false,
    currency: 'USD',
    owner: { id: 'ana' },
    shares: [share('eu', 250, 'claimed')],
  },
]

test('o saldo junta o que cada um deve, sem misturar moedas nem pessoas', () => {
  const balances = openBalances(bills, 'eu')
  assert.deepEqual(Array.from(balances.keys()).sort(), ['', 'ana'])
  assert.deepEqual(Object.fromEntries(balances.get('ana')!), {
    BRL: 600,
    USD: -250,
  })
  assert.equal(balances.get('')!.get('BRL'), 300)
})

test('os totais contam só o que está em aberto e é meu', () => {
  const { receive, pay } = openTotals(bills, 'eu')
  assert.deepEqual(Object.fromEntries(receive), { BRL: 1300 })
  assert.deepEqual(Object.fromEntries(pay), { BRL: 400, USD: 250 })
})
