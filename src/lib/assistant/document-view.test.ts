import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { DocumentAnalysis } from '@/lib/whatsapp-assistant/document'
import { documentNote, documentView } from './document-view'

const receipt: DocumentAnalysis = {
  kind: 'receipt',
  direction: 'expanse',
  amount: 60,
  date: '2026-12-20',
  counterparty: 'Mercado Sol',
  description: 'Compras no Mercado Sol',
  cnpj: null,
  category: 'Mercado',
  issuer: null,
  dueDate: null,
  installments: 2,
  items: [
    {
      name: 'Arroz',
      quantity: 1,
      unitPrice: 60,
      totalPrice: 60,
      kind: 'recurring',
      detail: null,
      unit: 'un',
      size: null,
    } as DocumentAnalysis['items'][number],
  ],
  entries: [],
}
const view = (analysis: DocumentAnalysis) =>
  documentView({
    id: 'a',
    status: 'pending',
    direction: analysis.direction,
    data: { analysis, accountId: null },
  })

test('mostra o cupom com itens, categoria e parcelas', () => {
  const card = view(receipt)
  assert.equal(card.title, 'Mercado Sol')
  assert.equal(card.category, 'Mercado')
  assert.equal(card.installments, 2)
  assert.deepEqual(card.lines, [{ name: 'Arroz', amount: 60, date: null }])
})

test('mostra a fatura com o vencimento e cada lançamento', () => {
  const card = view({
    ...receipt,
    kind: 'card_statement',
    issuer: 'Nubank',
    dueDate: '2027-01-05',
    items: [],
    entries: [{ date: '2026-12-01', description: 'Uber', amount: 60 }],
  })
  assert.equal(card.title, 'Nubank')
  assert.equal(card.date, '2027-01-05')
  assert.equal(card.category, null)
  assert.equal(card.installments, 1)
  assert.deepEqual(card.lines, [
    { name: 'Uber', amount: 60, date: '2026-12-01' },
  ])
})

test('conta ao Monny o que foi lido e que nada foi salvo', () => {
  const note = documentNote(receipt)
  assert.match(note, /Mercado Sol/)
  assert.match(note, /Nada foi salvo/)
})
