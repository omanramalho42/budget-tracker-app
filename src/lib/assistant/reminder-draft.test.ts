import assert from 'node:assert/strict'
import test from 'node:test'

import { toReminderDraft } from './reminder-draft'

const bill = {
  kind: 'payable',
  title: 'Conta de luz',
  amount: 180.5,
  dueDate: '2027-01-10',
  recurrence: 'MONTHLY',
}

test('uma conta ganha os avisos padrão', () => {
  const draft = toReminderDraft(bill)
  assert.equal(draft?.daysBefore, 3)
  assert.equal(draft?.hour, 8)
  assert.equal(draft?.recurrence, 'MONTHLY')
})

test('uma cobrança não escolhe a ligação sozinha', () => {
  const draft = toReminderDraft({
    kind: 'receivable',
    title: 'João',
    amount: 50,
    dueDate: '2027-01-10',
    phone: '(85) 99999-0000',
  })
  assert.deepEqual(draft?.channels, ['whatsapp', 'email', 'sms'])
  assert.equal(draft?.recurrence, null)
  assert.equal(draft?.phone, '(85) 99999-0000')
})

test('o telefone de uma conta a pagar é ignorado', () => {
  assert.equal(toReminderDraft({ ...bill, phone: '123' })?.phone, '')
})

test('dados que não servem não viram rascunho', () => {
  for (const change of [
    { amount: 0 },
    { amount: '180' },
    { title: ' ' },
    { dueDate: '2027-02-30' },
    { dueDate: 'dia 10' },
    { kind: 'gasto' },
    { recurrence: 'DAILY' },
  ])
    assert.equal(toReminderDraft({ ...bill, ...change }), null)
  assert.equal(
    toReminderDraft({ ...bill, kind: 'receivable', phone: '12' }),
    null,
  )
})
