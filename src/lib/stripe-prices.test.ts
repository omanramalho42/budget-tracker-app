import assert from 'node:assert/strict'
import { test } from 'node:test'
import type Stripe from 'stripe'
import { currentOffers } from './stripe-prices'

function price(id: string, amount: number | null, created: number, interval = 'month', count = 1, extra = {}) {
  return {
    id, created, active: true, currency: 'brl', unit_amount: amount,
    recurring: { interval, interval_count: count, usage_type: 'licensed' }, ...extra,
  } as Stripe.Price
}

test('usa o preço ativo mais novo de cada período', () => {
  assert.deepEqual(
    currentOffers([
      price('antigo', 1499, 1),
      price('novo', 1999, 3),
      price('trimestre', 4990, 2, 'month', 3),
      price('ano', 15000, 2, 'year'),
    ]),
    {
      1: { amount: 1999, priceId: 'novo' },
      3: { amount: 4990, priceId: 'trimestre' },
      12: { amount: 15000, priceId: 'ano' },
    },
  )
})

test('ignora preços que a página não sabe vender', () => {
  assert.deepEqual(
    currentOffers([
      price('arquivado', 100, 9, 'month', 1, { active: false }),
      price('dolar', 100, 9, 'month', 1, { currency: 'usd' }),
      price('faixas', null, 9),
      price('por uso', 100, 9, 'month', 1, { recurring: { interval: 'month', interval_count: 1, usage_type: 'metered' } }),
      price('avulso', 100, 9, 'month', 1, { recurring: null }),
      price('por pacote', 100, 9, 'month', 1, { transform_quantity: { divide_by: 5, round: 'down' } }),
      price('semana', 100, 9, 'week'),
      price('semestre', 100, 9, 'month', 6),
    ]),
    {},
  )
})
