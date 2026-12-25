import assert from 'node:assert/strict'
import test from 'node:test'

import { readPaid } from './bill-paid-text'

const titles = ['Conta de luz', 'Aluguel', 'Parcela 3']

test('entende a conta paga, com ou sem nome e valor', () => {
  const none = { index: null, amount: null }
  for (const text of ['Paguei', 'já paguei!', 'I have paid', 'Ya pagué'])
    assert.deepEqual(readPaid(text, titles), none, text)
  assert.deepEqual(readPaid('paguei a luz', titles), { index: 0, amount: null })
  assert.deepEqual(readPaid('Paguei a conta de luz 142,50', titles), {
    index: 0,
    amount: 142.5,
  })
  assert.deepEqual(readPaid('paguei o aluguel R$ 1.200', titles), {
    index: 1,
    amount: 1200,
  })
  assert.deepEqual(readPaid('paid aluguel 99.90', titles), {
    index: 1,
    amount: 99.9,
  })
  assert.deepEqual(readPaid('paguei parcela 3', titles), {
    index: 2,
    amount: null,
  })
})

test('outro gasto ou conversa segue o caminho normal', () => {
  for (const text of [
    'paguei 30 no uber',
    'paguei uber 30',
    'paguei 30',
    'ainda não paguei a luz',
    'quanto paguei de luz?',
    'pagode 50',
    undefined,
  ])
    assert.equal(readPaid(text, titles), null, String(text))
})
