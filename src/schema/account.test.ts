import assert from 'node:assert/strict'
import { test } from 'node:test'

import { AccountSchema } from './account'

test('conta com Pix não pede limite nem dias da fatura', () => {
  for (const type of ['CHECKING', 'SAVINGS', 'WALLET', 'INVESTMENT'])
    assert.ok(
      AccountSchema.safeParse({ type, name: 'Pix', balance: 150 }).success,
      type,
    )
  // o cheque especial deixa a conta negativa
  assert.ok(
    AccountSchema.safeParse({ type: 'CHECKING', name: 'Pix', balance: -50 })
      .success,
  )
})

test('cartão de crédito continua pedindo limite, fechamento e vencimento', () => {
  const card = { type: 'CREDIT_CARD', name: 'Nubank' }
  const missing = AccountSchema.safeParse(card)
  assert.deepEqual(
    missing.error?.issues.map(({ path }) => path[0]),
    ['creditLimit', 'closingDay', 'dueDay'],
  )
  assert.ok(
    AccountSchema.safeParse({
      ...card,
      creditLimit: 1000,
      closingDay: 3,
      dueDay: 10,
    }).success,
  )
})
