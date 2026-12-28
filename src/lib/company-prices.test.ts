import assert from 'node:assert/strict'
import { test } from 'node:test'

import { quoteProducts, type BoughtItem } from './company-prices'

const item = (rest: Partial<BoughtItem>): BoughtItem => ({
  name: 'Gasolina comum',
  unitPrice: 6,
  quantity: 1,
  unit: 'l',
  size: null,
  date: '2026-10-01',
  ...rest,
})

test('mostra a alta desde a última compra e desde a primeira', () => {
  const [quote] = quoteProducts([
    item({ unitPrice: 6.6, date: '2026-12-01', name: 'GASOLINA COMUM' }),
    item({ unitPrice: 5 }),
    item({ unitPrice: 6, date: '2026-11-01' }),
  ])
  assert.equal(quote.price, 6.6)
  assert.deepEqual(quote.change, { amount: 0.6, percent: 10 })
  assert.deepEqual(quote.total, { amount: 1.6, percent: 32 })
  assert.deepEqual(
    quote.points.map(({ price }) => price),
    [5, 6, 6.6],
  )
})

test('uma compra só ainda não tem variação', () => {
  const [quote] = quoteProducts([item({})])
  assert.equal(quote.change, null)
  assert.equal(quote.total, null)
})

test('no mesmo dia vale a média pela quantidade', () => {
  const [quote] = quoteProducts([
    item({ unitPrice: 4, quantity: 3 }),
    item({ unitPrice: 8, quantity: 1 }),
  ])
  assert.equal(quote.price, 5)
})

test('tamanhos diferentes são produtos diferentes, e quem mudou vem antes', () => {
  const quotes = quoteProducts([
    item({ name: 'Café', size: '250 g', unit: 'un', unitPrice: 12 }),
    item({ name: 'Café', size: '500 g', unit: 'un', unitPrice: 20 }),
    item({
      name: 'Café',
      size: '500 g',
      unit: 'un',
      unitPrice: 15,
      date: '2026-11-01',
    }),
    item({ name: 'Brinde', unitPrice: 0 }),
  ])
  assert.equal(quotes.length, 2)
  assert.deepEqual(quotes[0].change, { amount: -5, percent: -25 })
})
