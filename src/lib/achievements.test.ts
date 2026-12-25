import assert from 'node:assert/strict'
import test from 'node:test'

import { TIME_ZONES } from '@/i18n/time-zones'

import {
  ACHIEVEMENTS,
  fireLevel,
  moneyLevel,
  reached,
  shiftDay,
  streakOf,
  toDay,
  weekday,
  type Facts,
} from './achievements'

const nothing: Facts = {
  streak: 0,
  records: 0,
  access: 0,
  categories: 0,
  deposits: 0,
  goals: 0,
  blue: 0,
  cap: 0,
  invoices: 0,
  flows: 0,
  scans: 0,
  limits: 0,
  searches: 0,
  chats: 0,
  alerts: 0,
  bills: 0,
  loans: 0,
  calls: 0,
  trail: 0,
}

test('a sequência conta dias seguidos, atravessando mês e ano', () => {
  const days = ['2026-12-30', '2026-12-31', '2027-01-01']
  assert.deepEqual(streakOf(days, '2027-01-01'), {
    current: 3,
    best: 3,
    recordedToday: true,
  })
})

test('sem transação hoje, a sequência de ontem ainda vale', () => {
  const days = ['2026-12-23', '2026-12-24']
  assert.deepEqual(streakOf(days, '2026-12-25'), {
    current: 2,
    best: 2,
    recordedToday: false,
  })
})

test('um dia sem transação zera a atual e mantém a melhor', () => {
  const days = ['2026-12-24', '2026-12-10', '2026-12-12', '2026-12-11']
  assert.equal(streakOf(days, '2026-12-24').current, 1)
  assert.equal(streakOf(days, '2026-12-26').current, 0)
  assert.equal(streakOf(days, '2026-12-26').best, 3)
  assert.deepEqual(streakOf([], '2026-12-26'), {
    current: 0,
    best: 0,
    recordedToday: false,
  })
})

test('o dia vira no fuso do país', () => {
  const now = new Date('2026-12-25T02:30:00Z')
  assert.equal(toDay(now, TIME_ZONES.BR), '2026-12-24')
  assert.equal(toDay(now, TIME_ZONES.JP), '2026-12-25')
  for (const zone of Object.values(TIME_ZONES))
    assert.match(toDay(now, zone), /^2026-12-2[45]$/)
})

test('a semana começa na segunda', () => {
  assert.equal(weekday('2026-12-21'), 0)
  assert.equal(weekday('2026-12-27'), 6)
  assert.equal(shiftDay('2028-02-28', 1), '2028-02-29')
})

test('cada conquista abre ao chegar na meta', () => {
  assert.deepEqual(reached(nothing), [])
  assert.deepEqual(reached({ ...nothing, records: 49 }), ['records_1'])
  assert.deepEqual(reached({ ...nothing, streak: 7, goals: 1 }), [
    'streak_3',
    'streak_7',
    'goals_1',
  ])
  const keys = ACHIEVEMENTS.map(({ key }) => key)
  assert.equal(new Set(keys).size, keys.length)
})

test('o fogo cresce até o sétimo dia', () => {
  assert.deepEqual([0, 3, 7, 40].map(fireLevel), [0, 3, 7, 7])
})

test('o nível de dinheiro segue a parte que sobrou do mês', () => {
  const level = (income: number, expense: number) =>
    moneyLevel(income, expense)?.level
  assert.equal(moneyLevel(0, 0), null)
  assert.equal(level(0, 50), 1)
  assert.equal(level(1000, 1500), 1)
  assert.equal(level(1000, 1050), 2)
  assert.equal(level(1000, 1000), 3)
  assert.equal(level(1000, 900), 4)
  assert.equal(level(1000, 700), 5)
  assert.equal(level(1000, 500), 6)
  assert.equal(level(1000, 0), 6)
  assert.equal(moneyLevel(1000, 950)?.missing, 50)
  assert.equal(moneyLevel(1000, 0)?.missing, null)
})
