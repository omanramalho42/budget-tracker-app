import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  balanceReply,
  interpretQuestion,
  listReply,
  looksLikeQuestion,
  productReply,
  shiftDay,
  summaryReply,
} from './question'
import { interpretRequest } from './request'
import { pt } from './texts/pt'

const today = '2026-12-23'
const raw = {
  action: 'question',
  question: 'summary',
  questionDirection: 'expanse',
  from: '2026-12-22',
  to: '2026-12-22',
  search: null,
  category: null,
  issuer: null,
}
const ask = (changes: object = {}) => {
  const question = interpretQuestion({ ...raw, ...changes }, today)
  assert.ok(question)
  return question
}
const money = (value: number, currency = 'BRL') =>
  `${currency} ${value.toFixed(2)}`

test('"quanto gastei ontem?" vira uma consulta, não um lançamento', () => {
  const reading = interpretRequest(raw, today)
  assert.ok(reading.action === 'question')
  assert.equal(reading.question.from, '2026-12-22')
  assert.equal(reading.question.to, '2026-12-22')
  assert.equal(
    interpretRequest({ ...raw, question: 'none' }, today).action,
    'other',
  )
})

test('completa e corrige o período', () => {
  const period = (changes: object) => {
    const { from, to } = ask(changes)
    return [from, to]
  }
  const none = { from: null, to: null }
  assert.deepEqual(period(none), ['2026-12-01', today])
  assert.deepEqual(period({ ...none, question: 'list' }), [null, today])
  // o mês atual não inclui parcelas futuras, mas o mês que vem sim
  assert.deepEqual(period({ from: '2026-12-01', to: '2026-12-31' }), [
    '2026-12-01',
    today,
  ])
  assert.deepEqual(period({ from: '2027-01-01', to: '2027-01-31' }), [
    '2027-01-01',
    '2027-01-31',
  ])
  assert.deepEqual(period({ from: '2026-12-20', to: '2026-12-10' }), [
    '2026-12-10',
    '2026-12-20',
  ])
  assert.equal(shiftDay('2026-12-31', 1), '2027-01-01')
})

test('o pedido da foto leva o valor e a quantidade', () => {
  const none = { from: null, to: null, question: 'receipt' }
  assert.deepEqual(ask({ ...none, amount: 12.63, receiptCount: 3 }).receipt, {
    amount: 12.63,
    count: 3,
  })
  // sem período dito, vale qualquer nota até hoje
  const latest = ask({ ...none, amount: null, receiptCount: null })
  assert.deepEqual(latest.receipt, { amount: null, count: 1 })
  assert.equal(latest.from, null)
  assert.equal(ask({ amount: 10 }).receipt, undefined)
})

test('resume os gastos com o detalhe por categoria', () => {
  const rows = [
    { type: 'expanse', name: 'Transporte', amount: 18.9, count: 1 },
    { type: 'expanse', name: 'Mercado', amount: 40, count: 2 },
  ]
  assert.equal(
    summaryReply(pt, ask(), today, rows, money),
    [
      '📊 Ontem (22/12/2026)',
      'Você gastou *BRL 58.90* (3 lançamentos)',
      '',
      'Onde foi mais:',
      '• Mercado: BRL 40.00',
      '• Transporte: BRL 18.90',
    ].join('\n'),
  )
  assert.match(
    summaryReply(pt, ask(), today, [], money),
    /Não encontrei gastos/,
  )
})

test('mostra a diferença entre entradas e gastos', () => {
  const reply = summaryReply(
    pt,
    ask({ questionDirection: 'both' }),
    today,
    [
      { type: 'income', name: 'Salário', amount: 100, count: 1 },
      { type: 'expanse', name: 'Mercado', amount: 40, count: 1 },
    ],
    money,
  )
  assert.match(reply, /Você recebeu \*BRL 100\.00\* \(1 lançamento\)/)
  assert.match(reply, /Diferença: \*BRL 60\.00\*/)
})

test('lista os lançamentos dentro do limite de uma mensagem', () => {
  const row = {
    type: 'expanse',
    description: 'x'.repeat(200),
    category: 'Mercado',
    amount: 1234567.89,
    date: today,
  }
  const reply = listReply(
    pt,
    ask({ question: 'list' }),
    today,
    Array(10).fill(row),
    42,
    money,
  )
  assert.match(reply, /10 mais recentes de 42/)
  // o Twilio recusa acima de 1600, e o áudio ainda repete até 300
  assert.ok(reply.length < 1200)
})

test('mostra o saldo de cada conta na própria moeda', () => {
  const reply = balanceReply(
    pt,
    [
      { name: 'Bradesco', balance: 95, currency: 'BRL', isCard: false },
      { name: 'Nubank', balance: -20, currency: 'USD', isCard: true },
    ],
    money,
  )
  assert.match(reply, /Bradesco: BRL 95\.00/)
  assert.match(reply, /Nubank \(cartão\): USD -20\.00/)
})

test('reconhece perguntas com um lançamento pendente', () => {
  for (const text of [
    'Oi Budge, quanto foi que eu gastei ontem ao total?',
    'quanto gastei este mês',
    'onde gastei mais?',
    'qual o saldo do Bradesco?',
    'quanto eu tenho na conta',
    'me mostra os últimos lançamentos',
    'meus gastos de hoje',
    'me manda a nota do São Luiz',
    'cadê o comprovante do Pix?',
    'quero ver a foto do cupom de ontem',
  ])
    assert.equal(looksLikeQuestion(text), true, text)
  for (const text of [
    'sim',
    '1',
    'cancelar',
    'é um gasto',
    'É uma entrada',
    'Confirmar gasto',
    'recebi',
    'Bradesco',
    'Minha conta',
    'mais',
    '',
    undefined,
  ])
    assert.equal(looksLikeQuestion(text), false, String(text))
})

test('perguntar da garantia de um produto é uma consulta', () => {
  const question = ask({ question: 'product', search: 'geladeira' })
  assert.equal(question.kind, 'product')
  assert.equal(question.search, 'geladeira')
  assert.ok(looksLikeQuestion('até quando vai a garantia da geladeira?'))
  assert.ok(looksLikeQuestion('a garantia da TV vence quando'))
  assert.equal(looksLikeQuestion('paguei 80 de garantia estendida'), false)
})

test('a resposta de um produto traz preço, loja, garantia e fotos', () => {
  const product = {
    title: 'Geladeira',
    description: 'Inox, 400 L',
    price: 2500,
    currency: 'BRL',
    merchant: 'Loja A',
    boughtAt: '2026-12-01',
    warrantyUntil: '2027-12-01',
    photos: 2,
  }
  const reply = productReply(pt, today, [product], money)
  for (const part of [
    'Geladeira',
    'Inox',
    'BRL 2500.00',
    'Loja A',
    '01/12/2027',
    '2 fotos',
  ])
    assert.ok(reply.includes(part), part)
  const ended = productReply(
    pt,
    today,
    [{ ...product, warrantyUntil: '2026-12-01' }],
    money,
  )
  assert.ok(ended.includes('terminou'))
  assert.equal(productReply(pt, today, [], money), pt.product.notFound)
  const many = productReply(pt, today, Array(7).fill(product), money)
  assert.ok(many.includes(pt.product.others(2)))
})
