import assert from 'node:assert/strict'
import test from 'node:test'
import { itemDetailSchema, itemKindSchema, withoutPlates } from './item-kinds'

test('ignora um tipo que não existe', () => {
  assert.equal(itemKindSchema.parse('service'), 'service')
  assert.equal(itemKindSchema.parse('outro'), null)
  assert.equal(itemKindSchema.parse(undefined), null)
})

test('detalhe vazio vira null', () => {
  assert.equal(itemDetailSchema.parse('  '), null)
  assert.equal(itemDetailSchema.parse(' Gol 1.0 '), 'Gol 1.0')
})

test('tira a placa do carro', () => {
  assert.equal(withoutPlates('Gol 1.0 ABC-1234'), 'Gol 1.0')
  assert.equal(withoutPlates('Gol ABC 1234'), 'Gol')
  assert.equal(withoutPlates('Onix abc1d23 2020'), 'Onix 2020')
  assert.equal(withoutPlates('Corolla XEI 2015'), 'Corolla XEI 2015')
})
