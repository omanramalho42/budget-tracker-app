import assert from 'node:assert/strict'
import { test } from 'node:test'

import { dayAhead, dayRecap } from './day-recap'

const today = '2026-12-25'
const entry = (
  date: string,
  amount: number,
  name = 'Mercado',
  type = 'expanse',
  currency: string | null = null,
) => ({
  type,
  amount,
  date: new Date(date),
  description: `${name} ${amount}`,
  category: { name },
  account: currency ? { currency } : null,
})
const past = [20, 21, 22, 23, 24].map((day) =>
  entry(`2026-12-${day}T00:00:00Z`, 50),
)

test('sem lançamento hoje, não há o que contar', () => {
  assert.equal(dayRecap(past, today, 'BRL'), null)
})

test('usa o dia de Fortaleza e o dia das importações', () => {
  const recap = dayRecap(
    [
      entry('2026-12-26T01:00:00Z', 10), // 22h do dia 25
      entry('2026-12-25T01:00:00Z', 20), // 22h do dia 24
      entry('2026-12-25T00:00:00Z', 30), // importado com a data 25
      entry('2026-12-26T00:00:00Z', 40), // importado com a data 26
    ],
    today,
    'BRL',
  )
  assert.equal(recap?.quantidade, 2)
  assert.deepEqual(recap?.total_gasto, ['R$ 40,00'])
})

test('compara com a média dos dias com gastos', () => {
  const recap = dayRecap(
    [
      ...past,
      entry('2026-12-25T15:00:00Z', 100),
      entry('2026-12-25T16:00:00Z', 500, 'Salário', 'income'),
    ],
    today,
    'BRL',
  )
  assert.deepEqual(recap?.total_recebido, ['R$ 500,00'])
  assert.equal(recap?.historico?.media_por_dia_com_gastos, 'R$ 50,00')
  assert.equal(
    recap?.historico?.hoje_comparado_com_a_media,
    '100% acima da média',
  )
  assert.equal(
    recap?.historico?.maior_categoria_de_hoje?.media_nesses_dias,
    'R$ 50,00',
  )
})

test('com pouco histórico, não compara', () => {
  const recap = dayRecap(
    [...past.slice(0, 4), entry('2026-12-25T15:00:00Z', 100)],
    today,
    'BRL',
  )
  assert.equal(recap?.historico, null)
})

test('não soma moedas diferentes', () => {
  const recap = dayRecap(
    [
      ...past,
      entry('2026-12-25T15:00:00Z', 50),
      entry('2026-12-25T15:00:00Z', 9, 'Café', 'expanse', 'USD'),
    ],
    today,
    'BRL',
  )
  assert.equal(recap?.total_gasto.length, 2)
  assert.equal(recap?.historico?.gasto_de_hoje, 'R$ 50,00')
})

test('lembra do que venceu, de quem paga até amanhã e das contas da semana', () => {
  const reminder = (kind: string, title: string, day: string) => ({
    kind,
    title,
    amount: 100,
    paidAmount: 30,
    currency: 'BRL',
    dueDate: new Date(`${day}T00:00:00Z`),
  })
  const { a_receber, a_pagar } = dayAhead(
    [
      reminder('receivable', 'João', '2026-12-26'),
      reminder('receivable', 'Bia', '2026-12-27'),
      reminder('payable', 'Internet', '2027-01-01'),
      reminder('payable', 'Luz', '2026-12-22'),
      reminder('payable', 'Aluguel', '2027-01-02'),
      reminder('payable', 'Antiga', '2026-10-01'),
    ],
    today,
  )
  assert.deepEqual(a_receber.itens, [
    {
      nome: 'João',
      valor: 'R$ 70,00',
      vencimento: '2026-12-26',
      quando: 'amanhã',
    },
  ])
  assert.deepEqual(
    a_pagar.itens.map(({ nome, quando }) => [nome, quando]),
    [
      ['Luz', 'venceu há 3 dias'],
      ['Internet', 'em 7 dias'],
    ],
  )
  assert.equal(a_pagar.atrasados.quantidade, 2)
  assert.equal(a_pagar.hoje.quantidade, 0)
  assert.equal(a_receber.amanha.quantidade, 1)
})
