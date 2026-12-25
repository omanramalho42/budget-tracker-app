import assert from 'node:assert/strict'
import test from 'node:test'

import {
  answersSchema,
  diagnose,
  stepProgress,
  traitsOf,
  type Answers,
} from './diagnosis'

const answers: Answers = {
  goal: 'reserve',
  income: 4000,
  essentials: 2500,
  extras: 1000,
  leak: 'food',
  debt: 'card',
  reserve: 'under1',
  habit: 'memory',
  people: 'alone',
  incomeType: 'fixed',
  impulse: 'sometimes',
  saving: 'leftover',
  surprise: 'card',
  blocker: 'start',
  currency: 'BRL',
}

test('calcula a nota, a sobra e o plano', () => {
  const result = diagnose(answers)
  assert.equal(result.left, 500)
  assert.deepEqual(result.areas, {
    debt: 74,
    month: 63,
    reserve: 28,
    habit: 31,
  })
  assert.equal(result.score, 52)
  assert.equal(result.level, 'cloudy')
  assert.equal(result.monthly, 500)
  assert.equal(result.target, 7500)
  assert.equal(result.months, 15)
  assert.equal(result.cap, 400)
  // o ponto mais fraco vem primeiro
  assert.deepEqual(result.steps, ['save', 'record', 'cap', 'bill', 'left'])
})

test('quem gasta mais do que ganha ainda recebe um começo possível', () => {
  const result = diagnose({ ...answers, essentials: 4500, debt: 'late' })
  assert.equal(result.left, -1500)
  assert.equal(result.areas.month, 0)
  assert.equal(result.monthly, 200)
  assert.equal(result.weakest, 'month')
})

test('os extremos ficam entre 0 e 100', () => {
  const best = diagnose({
    ...answers,
    essentials: 0,
    extras: 0,
    leak: undefined,
    debt: 'none',
    reserve: 'over6',
    habit: 'app',
    surprise: 'reserve',
    saving: 'monthly',
    impulse: 'rarely',
  })
  assert.equal(best.score, 100)
  assert.equal(best.cap, 0)
  assert.deepEqual(best.steps, ['record', 'left', 'save'])
  const worst = diagnose({
    ...answers,
    income: 1,
    essentials: 9000,
    debt: 'late',
    reserve: 'none',
    habit: 'never',
    surprise: 'loan',
    saving: 'never',
    impulse: 'often',
  })
  assert.equal(worst.score, 1)
  assert.ok(worst.monthly > 0 && worst.target >= worst.monthly)
})

test('recusa respostas inventadas', () => {
  assert.ok(answersSchema.safeParse(answers).success)
  for (const change of [
    { income: 0 },
    { extras: -1 },
    { goal: 'x' },
    { currency: 'XXX' },
    { essentials: Infinity },
  ])
    assert.ok(!answersSchema.safeParse({ ...answers, ...change }).success)
})

test('os passos andam com o que foi feito no app', () => {
  const nothing = {
    records: 0,
    bills: 0,
    monthIncome: 0,
    monthExpenses: 0,
    saved: 0,
    cap: { limit: 400, spent: 0 },
  }
  for (const step of ['record', 'cap', 'bill', 'left', 'save'] as const)
    assert.equal(stepProgress(step, nothing, 500), 0)
  assert.equal(stepProgress('record', { ...nothing, records: 5 }, 500), 0.5)
  assert.equal(stepProgress('save', { ...nothing, saved: 900 }, 500), 1)
  assert.equal(stepProgress('left', { ...nothing, monthExpenses: 50 }, 500), 0)
  const spent = (value: number) => ({
    ...nothing,
    cap: { limit: 400, spent: value },
  })
  assert.equal(stepProgress('cap', spent(400), 500), 1)
  assert.equal(stepProgress('cap', spent(401), 500), 0)
  assert.equal(stepProgress('cap', { ...nothing, cap: null }, 500), 0)
})

test('o perfil se forma com as respostas', () => {
  assert.deepEqual(traitsOf({}), [])
  assert.deepEqual(traitsOf({ income: 1000, essentials: 700 }), [
    'heavyEssentials',
  ])
  assert.ok(
    traitsOf({ income: 1000, essentials: 700, extras: 400 }).includes(
      'overspending',
    ),
  )
  assert.equal(diagnose(answers).profile, 'starter')
  assert.equal(diagnose({ ...answers, debt: 'late' }).profile, 'firefighter')
  assert.equal(diagnose({ ...answers, extras: 2000 }).profile, 'tightrope')
  assert.equal(
    diagnose({ ...answers, reserve: 'over6', saving: 'monthly', habit: 'app' })
      .profile,
    'builder',
  )
})

test('o plano muda com a renda, os dependentes e o impulso', () => {
  assert.equal(diagnose({ ...answers, incomeType: 'variable' }).target, 15000)
  assert.equal(diagnose({ ...answers, people: 'dependents' }).target, 15000)
  assert.equal(diagnose({ ...answers, impulse: 'often' }).cap, 300)
})
