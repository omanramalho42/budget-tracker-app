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
      : { product: 'x', priceCents, observedOn: '2026-12-01', mine: false },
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
  assert.equal(valueStores(data, basket)[0].basketCents, 1000)
  assert.deepEqual(
    valueStores(data, []).map((value) => [value.cnpj, value.basketCents]),
    [
      ['perto', null],
      ['longe', null],
    ],
  )
})
