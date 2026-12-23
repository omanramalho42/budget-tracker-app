import assert from 'node:assert/strict'
import { test } from 'node:test'
import { interpretRequest, looksLikeRequest } from './request'

const today = '2026-12-23'
const answer = {
  action: 'create',
  continuesPrevious: false,
  direction: 'expanse',
  amount: 25,
  date: null,
  description: 'Almoço',
  category: 'Alimentação',
  issuer: null,
  paidByCard: false,
  installments: null,
}
const read = (changes: object) =>
  interpretRequest({ ...answer, ...changes }, today)
const analysis = (changes: object) => {
  const reading = read(changes)
  assert.ok(reading.action === 'create')
  return reading.analysis
}

test('cria o lançamento com a data de hoje quando nenhuma foi dita', () => {
  const result = analysis({})
  assert.equal(result.kind, 'message')
  assert.equal(result.amount, 25)
  assert.equal(result.date, today)
  assert.equal(result.description, 'Almoço')
  assert.equal(result.installments, 1)
  assert.equal(result.unusualDate, false)
})

test('respeita a data dita e avisa quando ela é futura', () => {
  assert.equal(analysis({ date: '2026-12-22' }).date, '2026-12-22')
  assert.equal(analysis({ date: '2026-12-30' }).unusualDate, true)
})

test('pergunta o valor quando ele falta ou não serve', () => {
  for (const amount of [null, 0, -5, 0.001, 'vinte'])
    assert.equal(read({ amount }).action, 'missing_amount')
})

test('parcelas além do limite são registradas à vista, com aviso', () => {
  assert.equal(analysis({ installments: 10 }).installments, 10)
  const result = analysis({ installments: 100 })
  assert.equal(result.installments, 1)
  assert.equal(result.unsupportedInstallments, 100)
})

test('não cria lançamento para outras ações ou respostas inválidas', () => {
  assert.equal(read({ action: 'scan' }).action, 'scan')
  assert.equal(read({ action: 'multiple' }).action, 'multiple')
  assert.equal(read({ action: 'apagar tudo' }).action, 'other')
  assert.equal(interpretRequest(null, today).action, 'other')
})

test('reconhece um pedido novo com um lançamento pendente', () => {
  for (const text of [
    'ei budge quero criar uma transação de 24 reais',
    'budge almocei hoje e gastei 25 reais',
    'quero criar uma transação agora',
    'paguei 30 no uber',
    'recebi 500 de salário',
    'pode registrar 20 reais de pão',
    'não, foram 30 reais',
    'gastei vinte e cinco no almoço',
    'R$ 18,90 uber',
  ])
    assert.equal(looksLikeRequest(text), true, text)
})

test('não confunde respostas ao lançamento pendente com pedidos', () => {
  for (const text of [
    'sim',
    'ok',
    '1',
    '12',
    'cancelar',
    'Confirmar gasto',
    'É uma entrada',
    'recebi',
    'paguei',
    'mais',
    'Nubank',
    'Conta 2',
    'Banco Real',
    'cadastrar empresa',
    'agora não',
    '',
    undefined,
  ])
    assert.equal(looksLikeRequest(text), false, String(text))
})
