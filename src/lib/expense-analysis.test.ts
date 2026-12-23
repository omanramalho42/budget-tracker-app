import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createTranslator } from 'next-intl'
import pt from '../../messages/pt.json'
import { analyzeSpending } from './expense-analysis'

const t = createTranslator({
  locale: 'pt-BR',
  messages: pt,
  namespace: 'SpendingTips',
})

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
    { t, now: new Date('2027-01-23T12:00:00Z') },
  ).recurring.length

test('parcelas de uma compra não viram gasto recorrente', () => {
  assert.equal(recurring(['Loja Exemplo (1/2)', 'Loja Exemplo (2/2)']), 0)
})

test('a mesma cobrança em meses seguidos continua recorrente', () => {
  assert.equal(recurring(['Academia Exemplo', 'Academia Exemplo']), 1)
})

test('parcela não herda o gasto fixo de mesmo nome', () => {
  const { categories } = analyzeSpending(
    [
      expense('Loja Exemplo', '2026-12-22'),
      expense('Loja Exemplo', '2027-01-22'),
      expense('Loja Exemplo (1/2)', '2027-01-22'),
    ],
    [],
    { t, now: new Date('2027-01-23T12:00:00Z') },
  )
  assert.ok(Math.abs(categories[0].fixedShare - 2 / 3) < 1e-9)
})
