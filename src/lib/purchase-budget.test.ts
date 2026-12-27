import assert from 'node:assert/strict'
import test from 'node:test'

import {
  bundleTotals,
  deliveryStatus,
  primaryPicks,
  rankOffers,
  safeSpend,
} from './purchase-budget'

const day = (value: string) => new Date(`${value}T00:00:00Z`)
const none = {
  cash: null,
  invoice: 0,
  bills: 0,
  reserved: 0,
  categoryLeft: null,
  budget: null,
}
const offer = (
  price: number,
  shippingCost: number | null = 0,
  arrival: string | null = null,
) => ({
  price,
  shippingCost,
  estimatedDeliveryAt: arrival ? day(arrival) : null,
})

test('o teto é o menor entre caixa livre, limite da categoria e teto dito', () => {
  const full = {
    cash: 3000,
    invoice: 1200,
    bills: 300,
    reserved: 1000,
    categoryLeft: 600,
    budget: 550,
  }
  assert.deepEqual(safeSpend(full), {
    free: 500,
    limit: 500,
    limitedBy: 'cash',
  })
  assert.equal(safeSpend({ ...full, cash: 9000 }).limitedBy, 'budget')
  assert.equal(
    safeSpend({ ...full, cash: 9000, budget: null }).limitedBy,
    'category',
  )
})

test('caixa comprometido vira teto zero, e sem dados o teto é desconhecido', () => {
  assert.deepEqual(safeSpend({ ...none, cash: 100, invoice: 400 }), {
    free: -300,
    limit: 0,
    limitedBy: 'cash',
  })
  assert.deepEqual(safeSpend(none), {
    free: null,
    limit: null,
    limitedBy: null,
  })
})

test('o total soma preço e frete só do que foi escolhido, em centavos', () => {
  const items = [
    { ...offer(0.1, 0.2), status: 'SELECTED' },
    { ...offer(100, null), status: 'SELECTED' },
    { ...offer(500), status: 'CANDIDATE' },
  ]
  const totals = bundleTotals(items, 100.3)
  assert.equal(totals.total, 100.3)
  assert.equal(totals.left, 0)
  assert.equal(totals.over, false)
  assert.equal(totals.missingShipping, true)
  assert.equal(bundleTotals(items, 100.29).over, true)
  assert.equal(bundleTotals(items, null).left, null)
})

test('a entrega no último dia ainda está no prazo', () => {
  const deadline = day('2027-01-10')
  assert.equal(deliveryStatus(day('2027-01-10'), deadline), 'onTime')
  assert.equal(deliveryStatus(day('2027-01-11'), deadline), 'late')
  assert.equal(deliveryStatus(null, deadline), 'unknown')
  assert.equal(deliveryStatus(day('2027-01-11'), null), 'none')
})

test('ordena por prazo e depois pelo total com frete', () => {
  const late = offer(10, 0, '2027-02-01')
  const unknown = offer(20)
  const cheap = offer(50, 30, '2027-01-05')
  const best = offer(70, 0, '2027-01-09')
  assert.deepEqual(
    rankOffers([late, unknown, cheap, best], day('2027-01-10')),
    [best, cheap, unknown, late],
  )
})

test('a sugestão não atrasa e cabe no que resta do teto', () => {
  const deadline = day('2027-01-10')
  const first = offer(80, 10, '2027-01-08')
  const late = offer(5, 0, '2027-02-01')
  const fits = offer(10, 0, '2027-01-08')
  const picks = (limit: number | null) =>
    primaryPicks(
      [
        { offers: [first], chosen: null },
        { offers: [late, fits], chosen: null },
      ],
      { deadline, limit },
    )
  assert.deepEqual(picks(100), [first, fits])
  assert.deepEqual(picks(99), [first, null])
  assert.deepEqual(picks(50), [null, fits])
  assert.deepEqual(picks(null), [first, fits])
})

test('a sugestão não promete prazo nem teto que não dá para conferir', () => {
  const pick = (
    value: ReturnType<typeof offer>,
    deadline: Date | null,
    limit: number | null,
  ) => primaryPicks([{ offers: [value], chosen: null }], { deadline, limit })[0]
  const noArrival = offer(10)
  assert.equal(pick(noArrival, day('2027-01-10'), 100), null)
  assert.equal(pick(noArrival, null, 100), noArrival)
  const noShipping = offer(100, null)
  assert.equal(pick(noShipping, null, 100), null)
  assert.equal(pick(noShipping, null, null), noShipping)
})

test('a sugestão acompanha o que a pessoa escolheu', () => {
  const [small, big, other] = [offer(40), offer(90), offer(50)]
  const picks = (chosen: ReturnType<typeof offer> | null) =>
    primaryPicks(
      [
        { offers: [small, big], chosen },
        { offers: [other], chosen: null },
      ],
      { deadline: null, limit: 100 },
    )
  assert.deepEqual(picks(null), [small, other])
  assert.deepEqual(picks(small), [small, other])
  // com 90 no primeiro, sobram 10 para o segundo
  assert.deepEqual(picks(big), [small, null])
})
