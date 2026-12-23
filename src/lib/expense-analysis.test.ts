import assert from 'node:assert/strict'
import { test } from 'node:test'
import { analyzeSpending } from './expense-analysis'

const expense = (description: string, date: string) => ({
  amount: 84.95,
  type: 'expanse',
  date: new Date(`${date}T00:00:00Z`),
  description,
  isRecurring: false,
  category: { name: 'Compras', icon: '🛍️' },
})
const recurring = (descriptions: [string, string]) =>
  analyzeSpending(
    [
      expense(descriptions[0], '2026-12-22'),
      expense(descriptions[1], '2027-01-22'),
    ],
    [],
    { now: new Date('2027-01-23T12:00:00Z') },
  ).recurring.length

test('parcelas de uma compra não viram gasto recorrente', () => {
  assert.equal(recurring(['Loja Exemplo (1/2)', 'Loja Exemplo (2/2)']), 0)
})

test('a mesma cobrança em meses seguidos continua recorrente', () => {
  assert.equal(recurring(['Academia Exemplo', 'Academia Exemplo']), 1)
})
