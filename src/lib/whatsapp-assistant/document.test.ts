import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  installmentCount,
  interpretDocument,
  parseDocumentDate,
  splitInstallments,
} from './document'

// Dados fictícios, no formato que a IA devolve
const today = '2026-12-23'
const answer = {
  kind: 'receipt',
  direction: 'expanse',
  amount: 169.9,
  date: '2026-12-22',
  counterparty: 'Loja Exemplo',
  description: 'Compra na Loja Exemplo',
  cnpj: '11.222.333/0001-81',
  category: null,
  paidByCard: true,
  installments: null,
  items: [
    { name: 'Camiseta', quantity: 1, unitPrice: 169.9, totalPrice: 169.9 },
  ],
  issuer: null,
  dueDate: null,
  entries: [],
}
const read = (changes: object) =>
  interpretDocument({ ...answer, ...changes }, today)
const analysis = (changes: object) => {
  const reading = read(changes)
  assert.ok(reading.ok)
  return reading.analysis
}

test('lê uma nota à vista', () => {
  const result = analysis({})
  assert.equal(result.amount, 169.9)
  assert.equal(result.date, today.replace('23', '22'))
  assert.equal(result.cnpj, '11222333000181')
  assert.equal(result.installments, 1)
  assert.equal(result.amountFromItems, false)
  assert.equal(result.unusualDate, false)
})

test('usa a soma dos itens quando o total está cortado na foto', () => {
  const result = analysis({ amount: null })
  assert.equal(result.amount, 169.9)
  assert.equal(result.amountFromItems, true)
})

test('lê peso, tamanho e desconto dos itens', () => {
  const { items, amount } = analysis({
    amount: 12.63,
    items: [
      {
        name: 'Refrigerante Coca-Cola',
        quantity: 1,
        unitPrice: 8.29,
        totalPrice: 8.29,
        unit: 'un',
        size: '1,',
        discount: 0.34,
      },
      {
        name: 'Pão carioca',
        quantity: 0.174,
        unitPrice: 26.9,
        totalPrice: 4.68,
        unit: 'kg',
        size: null,
        discount: 0,
      },
    ],
  })
  assert.equal(amount, 12.63)
  assert.equal(items[0].totalPrice, 7.95)
  // cortado no papel: melhor sem tamanho do que com um inventado
  assert.equal(items[0].size, null)
  assert.equal(items[1].unit, 'kg')
  // vai direto para o banco, que não tem a coluna do desconto
  assert.ok(!('discount' in items[0]))
})

test('não soma os itens se algum deles não foi lido', () => {
  const items = [...answer.items, { name: 'Calça', quantity: 1 }]
  assert.deepEqual(read({ amount: null, items }), {
    ok: false,
    reason: 'amount',
  })
})

test('informa o que faltou na leitura', () => {
  assert.deepEqual(read({ kind: 'other' }), { ok: false, reason: 'document' })
  assert.deepEqual(read({ date: null }), { ok: false, reason: 'date' })
  assert.deepEqual(read({ amount: null, items: [] }), {
    ok: false,
    reason: 'amount',
  })
})

test('aceita datas brasileiras e recusa as que não existem', () => {
  assert.equal(parseDocumentDate('22/12/26 21:58:32'), '2026-12-22')
  assert.equal(parseDocumentDate('22/12/2026'), '2026-12-22')
  assert.equal(parseDocumentDate('2026-12-22T21:58:32'), '2026-12-22')
  assert.equal(parseDocumentDate('31/02/2026'), null)
  assert.equal(parseDocumentDate(null), null)
})

test('marca datas improváveis para uma nova leitura', () => {
  assert.equal(analysis({ date: '2022-12-22' }).unusualDate, true)
  assert.equal(analysis({ date: '2026-12-24' }).unusualDate, true)
  assert.equal(analysis({ date: today }).unusualDate, false)
  assert.equal(analysis({ date: '2026-02-10' }).unusualDate, false)
})

test('reconhece as parcelas só em gastos', () => {
  const result = analysis({ installments: 2 })
  assert.equal(installmentCount(result, 'expanse'), 2)
  assert.equal(installmentCount(result, 'income'), 1)
  assert.equal(analysis({ installments: 0 }).installments, 1)
  assert.equal(analysis({ installments: 2, kind: 'transfer' }).installments, 1)
})

test('na fatura, só datas futuras são improváveis', () => {
  const statement = (date: string) =>
    analysis({
      kind: 'card_statement',
      entries: [{ date, description: 'Loja', amount: 10 }],
    }).unusualDate
  assert.equal(statement('2024-05-10'), false)
  assert.equal(statement('2027-02-10'), true)
})

test('avisa quando há mais parcelas do que o limite', () => {
  const result = analysis({ installments: 61 })
  assert.equal(result.installments, 1)
  assert.equal(result.unsupportedInstallments, 61)
  assert.equal(analysis({ installments: 48 }).installments, 48)
})

test('rascunho antigo, sem o campo de parcelas, vale como à vista', () => {
  assert.equal(installmentCount({ kind: 'receipt' }, 'expanse'), 1)
})

test('divide a compra em meses seguidos, virando o ano', () => {
  assert.deepEqual(
    splitInstallments(169.9, '2026-12-22', 2).map((p) => [
      p.amount,
      p.date.toISOString().slice(0, 10),
    ]),
    [
      [84.95, '2026-12-22'],
      [84.95, '2027-01-22'],
    ],
  )
})

test('mantém o total ao dividir e ajusta o fim do mês', () => {
  const parcels = splitInstallments(100, '2026-12-31', 3)
  assert.deepEqual(
    parcels.map((p) => p.amount),
    [33.34, 33.33, 33.33],
  )
  assert.equal(parcels[2].date.toISOString().slice(0, 10), '2027-02-28')
})
