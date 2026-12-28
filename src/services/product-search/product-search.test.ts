import assert from 'node:assert/strict'
import test from 'node:test'

import { combinedProvider } from './combined'
import { pickVaried, withoutRepeats } from './distinct'
import { googleShoppingProvider } from './google-shopping'
import { mercadoLivreProvider } from './mercado-livre'
import { mockProvider } from './mock'
import { pricewiseProvider } from './pricewise'
import type { ProductOffer, ProductSearchProvider } from './types'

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
      source: 'pricewise',
      title: 'Fone QCY T13',
      merchant: 'Amazon',
      url: 'https://www.amazon.com.br/dp/B000000000',
      imageUrl: null,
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
      result({
        delivery: 'Frete grátis',
        thumbnail: 'https://img.example/1.jpg',
      }),
      result({
        source: 'KaBuM!',
        delivery: 'Frete grátis acima de R$ 199',
        thumbnail: 'http://img.example/2.jpg',
      }),
    ],
  })
  const [free, conditional] = await shopping()
  assert.deepEqual(free, {
    source: 'google-shopping',
    title: 'Fone QCY T13',
    merchant: 'Magalu',
    url: 'https://www.google.com/shopping/product/1',
    imageUrl: 'https://img.example/1.jpg',
    price: 109.9,
    shippingCost: 0,
    available: true,
    estimatedDeliveryAt: null,
  })
  assert.equal(conditional.shippingCost, null)
  // a tela é https, e uma foto sem ele não carregaria
  assert.equal(conditional.imageUrl, null)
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
      result({ source: 'KaBuM!', price: 'R$ 120,00', extracted_price: 120 }),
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

const offer = (title: string, merchant: string, price = 29.99) =>
  ({ title, merchant, price }) as ProductOffer

test('anúncio repetido na mesma loja vira um só, o mais barato', () => {
  const repeated = [
    offer('Apple case Bordô para iPhone', 'tkcases.com.br'),
    offer('Apple Case Bordo para iPhone', 'tkcases.com.br', 25),
    offer('Apple case Bordô para iPhone', 'Magalu'),
  ]
  assert.deepEqual(withoutRepeats(repeated), [repeated[1], repeated[2]])
})

test('a lista dá a vez a produtos e lojas diferentes', () => {
  const offers = [
    offer('Case Bordô', 'TK', 20),
    offer('Case Bordô', 'Magalu', 21),
    offer('Case Preta', 'TK', 22),
    offer('Capa Transparente', 'Amazon', 40),
  ]
  assert.deepEqual(pickVaried(offers, 3), [offers[0], offers[2], offers[3]])
  assert.deepEqual(pickVaried(offers, 6), offers)
})

const provider = (
  search: ProductSearchProvider['search'],
): ProductSearchProvider => ({ search })
const query = { text: 'capa', currency: 'BRL' }

test('as duas fontes se somam, e a falha de uma não derruba a outra', async (t) => {
  t.mock.method(console, 'warn', () => {})
  const a = offer('A', 'Magalu')
  const b = offer('B', 'Amazon')
  const finds = (found: ProductOffer) => provider(async () => [found])
  const fails = provider(async () => {
    throw new Error('blocked')
  })
  assert.deepEqual(await combinedProvider(finds(a), finds(b)).search(query), [
    a,
    b,
  ])
  assert.deepEqual(await combinedProvider(finds(a), fails).search(query), [a])
  assert.deepEqual(await combinedProvider(fails, finds(b)).search(query), [b])
  await assert.rejects(combinedProvider(fails, fails).search(query))
})

test('a fonte lenta não segura as ofertas que já chegaram', async (t) => {
  t.mock.method(console, 'warn', () => {})
  const a = offer('A', 'Magalu')
  const hangs = provider(
    ({ signal }) =>
      new Promise((_, reject) =>
        signal!.addEventListener('abort', () => reject(signal!.reason)),
      ),
  )
  const both = combinedProvider(
    provider(async () => [a]),
    hangs,
    10,
  )
  assert.deepEqual(await both.search(query), [a])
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

test('o Mercado Livre usa o catálogo e fica com o anúncio novo mais barato', async (t) => {
  const original = globalThis.fetch
  t.after(() => void (globalThis.fetch = original))
  const urls: string[] = []
  const listing = (price: number, rest: object = {}) => ({
    price,
    currency_id: 'BRL',
    condition: 'new',
    shipping: { free_shipping: false },
    ...rest,
  })
  globalThis.fetch = async (url) => {
    const { pathname } = new URL(String(url))
    urls.push(String(url))
    if (pathname === '/oauth/token')
      return Response.json({ access_token: 'token', expires_in: 21600 })
    if (pathname === '/products/search')
      return Response.json({
        results: [
          {
            id: 'MLB1',
            name: 'Fone JBL Tune 520',
            pictures: [{ url: 'http://http2.mlstatic.com/a.jpg' }],
          },
          { id: 'MLB2', name: 'Sem vendedor' },
          { id: 'MLB3', name: 'Com erro' },
        ],
      })
    if (pathname === '/products/MLB1/items')
      return Response.json({
        results: [
          listing(250),
          listing(90, { condition: 'used' }),
          listing(199.9, { shipping: { free_shipping: true } }),
        ],
      })
    return Response.json({}, { status: pathname.includes('MLB2') ? 404 : 500 })
  }
  const provider = mercadoLivreProvider('app', 'segredo')
  const query = { text: 'fone jbl', currency: 'BRL' }
  assert.deepEqual(await provider.search(query), [
    {
      source: 'mercado-livre',
      title: 'Fone JBL Tune 520',
      merchant: 'Mercado Livre',
      url: 'https://www.mercadolivre.com.br/p/MLB1',
      imageUrl: 'https://http2.mlstatic.com/a.jpg',
      price: 199.9,
      shippingCost: 0,
      available: true,
      estimatedDeliveryAt: null,
    },
  ])
  assert.match(urls[1], /site_id=MLB.*q=fone\+jbl/)
  await provider.search(query)
  // o token vale por horas
  assert.equal(urls.filter((url) => url.includes('/oauth/')).length, 1)
  assert.deepEqual(await provider.search({ ...query, currency: 'USD' }), [])
})
