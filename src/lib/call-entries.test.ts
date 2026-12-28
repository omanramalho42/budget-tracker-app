import assert from 'node:assert/strict'
import { test } from 'node:test'

import { interpretCallEntries, interpretWishAnswers } from './call-entries'

const today = '2026-12-25'
const entry = {
  direction: 'expanse',
  amount: 25,
  description: 'Almoço',
  date: null,
  category: 'Alimentação',
  reminder: null,
}

test('sem dia dito, ou no futuro, o lançamento é de hoje', () => {
  const dates = [null, '2026-12-24', '2027-01-03', 'amanhã'].map((date) => ({
    ...entry,
    date,
  }))
  assert.deepEqual(
    interpretCallEntries({ entries: dates }, today).map(({ date }) => date),
    [today, '2026-12-24', today, today],
  )
})

test('descarta o que ficou sem valor e guarda o resto', () => {
  const read = interpretCallEntries(
    {
      entries: [
        { ...entry, amount: null },
        { ...entry, amount: -3 },
        { ...entry, amount: 0.001 },
        { ...entry, direction: 'transfer' },
        { ...entry, amount: 18.905, description: ' ', direction: 'income' },
      ],
    },
    today,
  )
  assert.deepEqual(read, [
    {
      type: 'income',
      amount: 18.91,
      description: null,
      date: today,
      category: 'Alimentação',
      reminder: null,
      wish: null,
    },
  ])
})

test('uma resposta fora do formato é erro, para tentar de novo', () => {
  assert.throws(() => interpretCallEntries({}, today))
})

test('quitar uma conta usa o nome, o tipo e, sem valor dito, o valor dela', () => {
  const luz = {
    id: 'r1',
    kind: 'payable',
    title: 'Luz',
    remaining: 120.5,
    dueDate: '2026-12-26',
  }
  const joao = { ...luz, id: 'r2', kind: 'receivable', title: 'João' }
  const read = interpretCallEntries(
    {
      entries: [
        { ...entry, amount: null, reminder: 1 },
        { ...entry, amount: 50, reminder: 2 },
        { ...entry, amount: 120.5, reminder: 1 },
        { ...entry, amount: 10, reminder: 9 },
      ],
    },
    today,
    [luz, joao],
  )
  assert.deepEqual(
    read.map(({ type, amount, description, reminder }) => [
      type,
      amount,
      description,
      reminder?.id,
    ]),
    [
      ['expanse', 120.5, 'Luz', 'r1'],
      ['income', 50, 'João', 'r2'],
      ['expanse', 10, 'Almoço', undefined],
    ],
  )
})

test('um desejo comprado usa o nome e, sem valor dito, o preço dele', () => {
  const fone = { id: 'w1', title: 'Fone JBL', price: 199.9 }
  const raw = {
    entries: [
      { ...entry, amount: null, description: null, wish: 1 },
      { ...entry, amount: 180, wish: 1 },
      { ...entry, wish: 9 },
    ],
    wishes: [
      { wish: 1, answer: 'stop' },
      { wish: 2, answer: 'dropped' },
      { wish: 1, answer: 'talvez' },
    ],
  }
  const read = interpretCallEntries(raw, today, [], [fone])
  assert.deepEqual(
    read.map(({ amount, description, wish }) => [amount, description, wish?.id]),
    [
      [199.9, 'Fone JBL', 'w1'],
      [25, 'Almoço', undefined],
    ],
  )
  assert.deepEqual(interpretWishAnswers(raw, [fone]), [
    { id: 'w1', answer: 'stop' },
  ])
  assert.deepEqual(interpretWishAnswers({}, [fone]), [])
})
