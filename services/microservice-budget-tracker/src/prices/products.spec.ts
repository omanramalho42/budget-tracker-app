import assert from 'node:assert/strict'
import { test } from 'vitest'
import { planBasket } from './plan.js'
import { isFuel, matches, parseProduct } from './products.js'

const hit = (query: string, product: string) =>
  matches(parseProduct(query), parseProduct(product))

test('lê o tamanho e ignora acentos', () => {
  assert.deepEqual(parseProduct('ARROZ BRANCO CAMIL 5KG'), {
    key: ' arroz branco camil ',
    size: 5000,
    sizeUnit: 'g',
  })
  assert.equal(parseProduct('Leite 1,5 L').size, 1500)
  assert.equal(parseProduct('CERV LATA 12X350ML').size, 4200)
  assert.equal(parseProduct('TOMATE KG').size, 1000)
})

test('acha o produto certo entre nomes de cupom', () => {
  assert.ok(hit('leite integral 1l', 'LEITE UHT INTEG BETANIA 1000ML'))
  assert.ok(hit('ovo', 'OVOS BRANCOS 30UN'))
  assert.ok(!hit('ovo', 'OVOMALTINE 300G'))
  assert.ok(!hit('leite', 'PAO DE LEITE'))
  assert.ok(!hit('arroz 5kg', 'ARROZ 1KG'))
})

test('reconhece combustível comum por litro', () => {
  const { key } = parseProduct('GASOLINA C COMUM')
  assert.ok(isFuel('gasolina', key, 589))
  assert.ok(!isFuel('gasolina', key, 15000))
  assert.ok(!isFuel('gasolina', parseProduct('GASOLINA ADITIVADA').key, 599))
})

const offer = (priceCents: number) => ({
  product: 'x',
  priceCents,
  observedOn: '2026-01-01',
  mine: false,
})
const origin = { lat: 0, lng: 0 }
const stores = (far: number) => [
  {
    cnpj: 'a',
    location: { lat: 0, lng: 0.01 },
    offers: [offer(500), offer(2000)],
  },
  {
    cnpj: 'b',
    location: { lat: 0, lng: far },
    offers: [offer(700), offer(1500)],
  },
]

test('divide a compra só se compensar o combustível', () => {
  const trip = { origin, centsPerKm: 60 }
  const near = planBasket(stores(0.02), [1, 1], trip)
  assert.equal(near.split?.productsCents, 2000)
  assert.equal(near.single[0].stops[0].cnpj, 'b')
  assert.equal(planBasket(stores(0.3), [1, 1], trip).split, null)
})

test('loja sem posição não ganha por parecer sem custo de trajeto', () => {
  const [a, b] = stores(0.02)
  const { single } = planBasket([a, { ...b, location: null }], [1, 1], {
    origin,
    centsPerKm: 60,
  })
  assert.equal(single[0].stops[0].cnpj, 'a')
})
