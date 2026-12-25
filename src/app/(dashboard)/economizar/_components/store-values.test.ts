import assert from 'node:assert/strict'
import test from 'node:test'

import { valueStores } from './store-values'

const store = (cnpj: string, prices: (number | null)[], distanceKm = 1) => ({
  cnpj,
  name: cnpj,
  district: null,
  city: null,
  state: null,
  distanceKm,
  lat: 0,
  lng: 0,
  match: null,
  offers: prices.map((priceCents) =>
    priceCents === null
      ? null
      : {
          product: 'x',
          priceCents,
          observedOn: '2026-12-01',
          mine: false,
          size: null,
          soldBy: null,
          perMeasure: null,
        },
  ),
})
const basket = [
  { name: 'leite', quantity: 2 },
  { name: 'ovos', quantity: 1 },
]

test('quem tem mais itens vem antes de quem só parece barato', () => {
  const values = valueStores(
    {
      items: ['leite', 'ovos'],
      stores: [
        store('parcial', [100, null]),
        store('cara', [500, 2000]),
        store('barata', [400, 2000]),
        store('sem-nada', [null, null]),
      ],
    },
    basket,
  )
  assert.deepEqual(
    values.map((value) => [value.cnpj, value.basketCents]),
    [
      ['barata', 2800],
      ['cara', 3000],
      ['parcial', 200],
      ['sem-nada', null],
    ],
  )
  assert.deepEqual(values[2].missingItems, ['ovos'])
})

test('ignora item já tirado da lista e, sem lista, ordena por distância', () => {
  const data = {
    items: ['leite', 'arroz'],
    stores: [store('longe', [500, 900], 5), store('perto', [500, 100], 1)],
  }
  const [first] = valueStores(data, basket)
  assert.equal(first.basketCents, 1000)
  // ovos ainda não foi consultado: a lista não está completa
  assert.deepEqual(first.missingItems, ['ovos'])
  assert.deepEqual(
    valueStores(data, []).map((value) => [value.cnpj, value.basketCents]),
    [
      ['perto', null],
      ['longe', null],
    ],
  )
})

test('quantidade apagada ou negativa não entra no total', () => {
  const data = { items: ['leite', 'ovos'], stores: [store('a', [500, 2000])] }
  for (const quantity of [0, -1]) {
    const [value] = valueStores(data, [{ name: 'leite', quantity }, basket[1]])
    assert.equal(value.basketCents, 2000)
    assert.deepEqual(value.missingItems, ['leite'])
  }
})
