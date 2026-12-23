import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  formatCnpj,
  isValidCnpj,
  nicheForCnae,
  normalizeCnpj,
  suggestCategory,
} from './cnpj'

test('confere os dígitos do CNPJ, inclusive o alfanumérico', () => {
  assert.ok(isValidCnpj(normalizeCnpj('11.222.333/0001-81')))
  // exemplo oficial da Receita para o CNPJ alfanumérico
  assert.ok(isValidCnpj(normalizeCnpj('12.abc.345/01de-35')))
  assert.ok(!isValidCnpj('11222333000182'))
  assert.ok(!isValidCnpj('00000000000000'))
  assert.ok(!isValidCnpj('123'))
})

test('formata o CNPJ', () => {
  assert.equal(formatCnpj('11222333000181'), '11.222.333/0001-81')
})

test('identifica o ramo pelo prefixo mais específico', () => {
  assert.equal(nicheForCnae('4781400')?.name, 'Vestuário')
  assert.equal(nicheForCnae('4711302')?.name, 'Mercado')
  assert.equal(nicheForCnae('5611201')?.name, 'Restaurantes')
  assert.equal(nicheForCnae('4789004')?.name, 'Pets')
  assert.equal(nicheForCnae('4713004'), null)
  assert.equal(nicheForCnae(null), null)
})

test('prefere uma categoria que o usuário já tem', () => {
  const categories = [
    { name: 'Popular', icon: '⭐' },
    { name: 'Roupas e calçados', icon: '👗' },
  ]
  assert.deepEqual(suggestCategory('4781400', categories), {
    name: 'Roupas e calçados',
    icon: '👗',
    isNew: false,
  })
})

test('sugere uma categoria nova quando nenhuma combina', () => {
  assert.deepEqual(
    suggestCategory('4781400', [{ name: 'Popular', icon: '⭐' }]),
    { name: 'Vestuário', icon: '👕', isNew: true },
  )
  // "Celular" não é "lar", nem "Petróleo" é "pet"
  assert.equal(
    suggestCategory('4754701', [{ name: 'Celular', icon: '📱' }])?.isNew,
    true,
  )
  assert.equal(
    suggestCategory('4789004', [{ name: 'Petróleo', icon: '🛢️' }])?.isNew,
    true,
  )
  assert.equal(suggestCategory('4713004', []), null)
})
