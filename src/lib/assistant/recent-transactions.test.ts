import assert from 'node:assert/strict'
import { test } from 'node:test'
import { recentTransactions } from './recent-transactions'

const entry = (day: string, description = 'Mercado', hour = 12) => ({
  type: 'expanse',
  amount: 10,
  date: new Date(`${day}T00:00:00Z`),
  createdAt: new Date(`${day}T${String(hour).padStart(2, '0')}:00:00Z`),
  description,
  category: { name: 'Alimentação' },
})
const range = { start: '2026-09-01', today: '2026-12-24' }

test('o último gasto vem primeiro, também entre os do mesmo dia', () => {
  const { lista, desde } = recentTransactions(
    [
      entry('2026-12-23'),
      entry('2026-12-24', 'Café', 9),
      entry('2026-12-24', 'Cinema', 20),
    ],
    range,
  )
  assert.deepEqual(
    lista.map(({ descricao }) => descricao),
    ['Cinema', 'Café', 'Mercado'],
  )
  assert.equal(desde, '2026-09-01')
})

test('à noite no Brasil, o dia seguinte em UTC ainda não entra', () => {
  const { lista } = recentTransactions(
    [entry('2026-12-24'), entry('2026-12-25')],
    range,
  )
  assert.deepEqual(
    lista.map(({ dia }) => dia),
    ['2026-12-24'],
  )
})

test('com muitos lançamentos, só entram dias completos', () => {
  const many = ['2026-12-24', '2026-12-23', '2026-12-22'].flatMap((day) =>
    Array.from({ length: 35 }, () => entry(day)),
  )
  const { lista, desde } = recentTransactions(many, range)
  assert.equal(lista.length, 70)
  assert.equal(desde, '2026-12-23')
})

test('um dia maior que o limite entra em parte, sem prometer estar completo', () => {
  const { lista, desde } = recentTransactions(
    Array.from({ length: 90 }, () => entry('2026-12-24')),
    range,
  )
  assert.equal(lista.length, 80)
  assert.equal(desde, null)
})
