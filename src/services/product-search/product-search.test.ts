import assert from 'node:assert/strict'
import test from 'node:test'

import { mockProvider } from './mock'
import { pricewiseProvider } from './pricewise'

const candidate = (rest: object = {}) => ({
  source: 'amazon',
  url: 'https://www.amazon.com.br/dp/B000000000',
  title: 'Fone QCY T13',
  verdict: 'similar',
  is_outlier: false,
  price: { price_amount: 109.9, shipping_amount: null, currency: 'BRL' },
  ...rest,
})

function answerWith(body: object, status = 200) {
  const calls: { url: string; init: RequestInit }[] = []
  globalThis.fetch = async (url, init) => {
    calls.push({ url: String(url), init: init! })
    return Response.json(body, { status })
  }
  return calls
}
const search = () =>
  pricewiseProvider('https://api.example/', 'chave').search({
    text: 'fone bluetooth',
    currency: 'BRL',
  })

test('o PriceWise recebe o nome e devolve ofertas no formato do app', async (t) => {
  const original = globalThis.fetch
  t.after(() => void (globalThis.fetch = original))
  const calls = answerWith({ candidates: [candidate()], source_errors: [] })
  assert.deepEqual(await search(), [
    {
      title: 'Fone QCY T13',
      merchant: 'Amazon',
      url: 'https://www.amazon.com.br/dp/B000000000',
      price: 109.9,
      shippingCost: null,
      available: true,
      estimatedDeliveryAt: null,
    },
  ])
  assert.equal(calls[0].url, 'https://api.example/v1/comparisons/evaluate')
  assert.equal(new Headers(calls[0].init.headers).get('x-api-key'), 'chave')
  const body = JSON.parse(String(calls[0].init.body))
  assert.equal(body.product.title, 'fone bluetooth')
  assert.equal(body.search_by_name, true)
})

test('descarta produto incerto, preço suspeito e outra moeda', async (t) => {
  const original = globalThis.fetch
  t.after(() => void (globalThis.fetch = original))
  answerWith({
    candidates: [
      candidate({ verdict: 'unverified' }),
      candidate({ is_outlier: true }),
      candidate({
        price: { price_amount: 20, shipping_amount: 0, currency: 'USD' },
      }),
      candidate({ url: 'javascript:alert(1)' }),
    ],
  })
  const offers = await search()
  assert.equal(offers.length, 1)
  assert.equal(offers[0].url, null)
})

test('loja bloqueada é falha, e nada encontrado é lista vazia', async (t) => {
  const original = globalThis.fetch
  t.after(() => void (globalThis.fetch = original))
  answerWith({ candidates: [], source_errors: [{ error_type: 'blocked' }] })
  await assert.rejects(search(), /blocked/)
  answerWith({ candidates: [], source_errors: [{ error_type: 'not_found' }] })
  assert.deepEqual(await search(), [])
  answerWith({}, 503)
  await assert.rejects(search(), /503/)
})

test('os exemplos são sempre os mesmos para o mesmo nome', async () => {
  const provider = mockProvider(() => new Date('2027-01-04T15:00:00Z'))
  const query = { text: 'Livro', currency: 'BRL' }
  const offers = await provider.search(query)
  assert.deepEqual(offers, await provider.search(query))
  assert.equal(
    offers[0].estimatedDeliveryAt?.toISOString(),
    '2027-01-07T00:00:00.000Z',
  )
})
