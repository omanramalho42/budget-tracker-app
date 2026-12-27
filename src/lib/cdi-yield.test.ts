import assert from 'node:assert/strict'
import test from 'node:test'

import {
  changePercent,
  dailyFactor,
  isBusinessDay,
  simulateYield,
} from './cdi-yield'

const day = (value: string) => new Date(`${value}T00:00:00Z`)
const rates = [{ since: day('2027-01-01'), annualRate: 13.65 }]
const yieldOf = (
  movements: [number, string][],
  since: string,
  today: string,
  rest: Partial<Parameters<typeof simulateYield>[0]> = {},
) =>
  simulateYield({
    movements: movements.map(([amount, date]) => ({ amount, day: day(date) })),
    rates,
    periods: [{ since: day(since), percent: 100 }],
    base: 0,
    today: day(today),
    ...rest,
  })

test('o CDI não rende em fim de semana nem em feriado nacional', () => {
  for (const date of [
    '2027-01-01',
    '2027-01-02',
    '2027-02-08', // Carnaval
    '2027-02-09',
    '2027-03-26', // Sexta-feira Santa
    '2027-05-27', // Corpus Christi
    '2026-04-03',
  ])
    assert.equal(isBusinessDay(day(date)), false, date)
  assert.equal(isBusinessDay(day('2027-02-10')), true)
})

test('100% do CDI por 252 dias úteis dá a taxa do ano', () => {
  assert.ok(Math.abs(dailyFactor(13.65, 100) ** 252 - 1.1365) < 1e-9)
})

test('rende só nos dias úteis e um dia depois do outro', () => {
  const factor = dailyFactor(13.65, 100)
  // de segunda a segunda são cinco dias úteis
  const { earned } = yieldOf([[1000, '2027-01-04']], '2027-01-04', '2027-01-11')
  assert.ok(Math.abs(earned - (1000 * factor ** 5 - 1000)) < 1e-9)
  // no mesmo dia ainda não rendeu
  assert.equal(
    yieldOf([[1000, '2027-01-04']], '2027-01-04', '2027-01-04').earned,
    0,
  )
})

test('aporte e retirada valem a partir do dia deles', () => {
  const factor = dailyFactor(13.65, 100) - 1
  const { earned, perDay } = yieldOf(
    [
      [1000, '2026-12-01'],
      [-1000, '2027-01-05'],
      [500, '2027-01-06'],
    ],
    '2027-01-04',
    '2027-01-06',
  )
  const first = 1000 * factor
  assert.ok(Math.abs(earned - (first + first * factor)) < 1e-9)
  // o aporte de hoje já conta para o próximo dia
  assert.ok(Math.abs(perDay - (500 + earned) * factor) < 1e-9)
})

test('uma taxa nova não muda os dias que já passaram', () => {
  const both = [...rates, { since: day('2027-01-05'), annualRate: 5 }]
  const { earned } = yieldOf(
    [[1000, '2027-01-04']],
    '2027-01-04',
    '2027-01-06',
    { rates: both },
  )
  const expected = 1000 * dailyFactor(13.65, 100) * dailyFactor(5, 100) - 1000
  assert.ok(Math.abs(earned - expected) < 1e-9)
})

test('trocar o percentual ou parar não muda os dias que já passaram', () => {
  const start = [{ since: day('2027-01-04'), percent: 100 }]
  const faster = changePercent(start, 120, day('2027-01-05'))
  const stopped = changePercent(faster, null, day('2027-01-06'))
  const result = yieldOf([[1000, '2027-01-04']], '2027-01-04', '2027-02-04', {
    periods: stopped,
  })
  const expected =
    1000 * dailyFactor(13.65, 100) * dailyFactor(13.65, 120) - 1000
  assert.ok(Math.abs(result.earned - expected) < 1e-9)
  assert.equal(result.perDay, 0)
  // duas trocas no mesmo dia: vale a última
  assert.deepEqual(changePercent(start, 110, day('2027-01-04')), [
    { since: day('2027-01-04'), percent: 110 },
  ])
  // desfazer o aporte tira também o que ele rendeu antes da troca
  assert.equal(
    yieldOf([], '2027-01-04', '2027-02-04', { periods: faster }).earned,
    0,
  )
})

test('sem taxa conhecida, fica o que já tinha rendido', () => {
  const result = yieldOf([[1000, '2027-01-04']], '2027-01-04', '2027-02-04', {
    rates: [],
    base: 3,
  })
  assert.deepEqual(result, { earned: 3, perDay: 0 })
})
