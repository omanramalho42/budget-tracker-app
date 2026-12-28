import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  flowOverTime,
  keepOrder,
  spendByCategory,
  totalsOf,
  type ChartRow,
} from './transaction-view'

const row = (rest: Partial<ChartRow> = {}): ChartRow => ({
  type: 'expanse',
  amount: 10,
  date: '2026-12-10T00:00:00.000Z',
  isActive: true,
  category: { id: 'a', name: 'Mercado', icon: '🛒' },
  ...rest,
})

test('mantém a ordem vista e põe o que é novo antes', () => {
  const ids = (rows: { id: string }[]) => rows.map(({ id }) => id).join('')
  const rows = Array.from('cxab', (id) => ({ id }))
  assert.equal(ids(keepOrder(rows, ['a', 'b', 'c'])), 'xabc')
  assert.equal(ids(keepOrder(rows, [])), 'cxab')
})

test('soma por dia só o que está ativo, com os dias vazios', () => {
  const { step, points } = flowOverTime(
    [
      row(),
      row({ amount: 0.2 }),
      row({ type: 'income', amount: 50 }),
      row({ amount: 99, isActive: false }),
      row({ date: '2026-12-12T23:30:00.000Z', amount: 5 }),
    ],
    '2026-12-10',
    '2026-12-12',
  )
  assert.equal(step, 'day')
  assert.deepEqual(
    points.map(({ income, expense }) => [income, expense]),
    [
      [50, 10.2],
      [0, 0],
      [0, 5],
    ],
  )
})

test('períodos longos viram semanas e meses, sem passar do fim', () => {
  const weeks = flowOverTime([], '2026-11-01', '2026-12-10')
  assert.equal(weeks.step, 'week')
  assert.equal(weeks.points.at(-1)?.to, '2026-12-10')
  const months = flowOverTime([row()], '2026-01-15', '2026-12-28')
  assert.equal(months.step, 'month')
  assert.equal(months.points.length, 12)
  assert.deepEqual(months.points[0], {
    from: '2026-01-15',
    to: '2026-01-31',
    income: 0,
    expense: 0,
  })
  assert.equal(months.points[11].expense, 10)
})

test('totais e categorias deixam as inativas de fora', () => {
  const rows = [
    row({ type: 'income', amount: 100 }),
    row({ amount: 999, isActive: false }),
    ...Array.from('abcdefg', (id, index) =>
      row({ amount: index + 1, category: { id, name: id, icon: '' } }),
    ),
  ]
  assert.deepEqual(totalsOf(rows), { income: 100, expense: 28, balance: 72 })
  const spend = spendByCategory(rows)
  assert.deepEqual(
    spend.map(({ id, amount }) => [id, amount]),
    [
      ['g', 7],
      ['f', 6],
      ['e', 5],
      ['d', 4],
      ['c', 3],
      [null, 3],
    ],
  )
  assert.equal(
    Math.round(spend.reduce((sum, { share }) => sum + share, 0)),
    100,
  )
  assert.deepEqual(spendByCategory([]), [])
})
