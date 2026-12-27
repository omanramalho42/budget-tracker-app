import assert from 'node:assert/strict'
import test from 'node:test'

import { googleShoppingProvider } from './google-shopping'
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

const shopping = (currency = 'BRL') =>
  googleShoppingProvider('chave').search({ text: 'fone bluetooth', currency })
const result = (rest: object = {}) => ({
  title: 'Fone QCY T13',
  source: 'Magalu',
  product_link: 'https://www.google.com/shopping/product/1',
  price: 'R$ 109,90',
  extracted_price: 109.9,
  ...rest,
})

test('o Google Shopping busca no Brasil e devolve ofertas no formato do app', async (t) => {
  const original = globalThis.fetch
  t.after(() => void (globalThis.fetch = original))
  const calls = answerWith({
    shopping_results: [
      result({ delivery: 'Frete grátis' }),
      result({ delivery: 'Frete grátis acima de R$ 199' }),
    ],
  })
  const [free, conditional] = await shopping()
  assert.deepEqual(free, {
    title: 'Fone QCY T13',
    merchant: 'Magalu',
    url: 'https://www.google.com/shopping/product/1',
    price: 109.9,
    shippingCost: 0,
    available: true,
    estimatedDeliveryAt: null,
  })
  assert.equal(conditional.shippingCost, null)
  const { searchParams } = new URL(calls[0].url)
  assert.equal(searchParams.get('q'), 'fone bluetooth')
  assert.equal(searchParams.get('gl'), 'br')
  assert.equal(searchParams.get('api_key'), 'chave')
  assert.deepEqual(await shopping('USD'), [])
  assert.equal(calls.length, 1)
})

test('o Google Shopping descarta usado, preço por mês, outra moeda e acessório', async (t) => {
  const original = globalThis.fetch
  t.after(() => void (globalThis.fetch = original))
  answerWith({
    shopping_results: [
      result(),
      result({ price: 'R$ 120,00', extracted_price: 120 }),
      result({ title: 'Capa', price: 'R$ 15,00', extracted_price: 15 }),
      result({ second_hand_condition: 'usado' }),
      result({ installment: { period: 12 } }),
      result({ price: 'US$ 90.00', extracted_price: 90 }),
      result({ price: undefined, extracted_price: undefined }),
    ],
  })
  assert.deepEqual(
    (await shopping()).map(({ price }) => price),
    [109.9, 120],
  )
})

test('o Google Shopping separa nada encontrado de falha', async (t) => {
  const original = globalThis.fetch
  t.after(() => void (globalThis.fetch = original))
  answerWith({
    error: "Google hasn't returned any results for this query.",
  })
  assert.deepEqual(await shopping(), [])
  answerWith({ error: 'Search failed' })
  await assert.rejects(shopping(), /Search failed/)
  answerWith({}, 429)
  await assert.rejects(shopping(), /429/)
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
