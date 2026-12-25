import assert from 'node:assert/strict'
import test from 'node:test'

import { MESSAGES } from '@/i18n/messages'

import { ACHIEVEMENTS } from './achievements'
import {
  buildTrail,
  choiceKey,
  continuesTrail,
  groupOf,
  mainStepsDone,
  TRAIL_STEPS,
  trailChoices,
  type TrailStep,
} from './trail'

const main = TRAIL_STEPS.slice(0, 8)
const build = (options: Partial<Parameters<typeof buildTrail>[0]> = {}) =>
  buildTrail({
    unlocked: [],
    skipped: [],
    deluxe: false,
    calls: false,
    ...options,
  })
const stateOf = (trail: ReturnType<typeof build>, step: TrailStep) =>
  trail.stages.flatMap(({ steps }) => steps).find(({ key }) => key === step)!
    .state

test('começa na primeira transação e abre um passo por vez', () => {
  const trail = build()
  assert.equal(trail.current, 'records_1')
  assert.equal(stateOf(trail, 'flows_2'), 'locked')
  assert.equal(build({ unlocked: ['records_1'] }).current, 'flows_2')
})

test('um passo feito fora da ordem já conta', () => {
  const trail = build({ unlocked: ['chats_1'] })
  assert.equal(trail.current, 'records_1')
  assert.equal(trail.done, 1)
  assert.equal(stateOf(trail, 'chats_1'), 'done')
})

test('o passo adiado libera o seguinte e volta no fim', () => {
  const skipped: TrailStep[] = ['scans_1']
  const some = build({ unlocked: ['records_1', 'flows_2'], skipped })
  assert.equal(some.current, 'limits_1')
  assert.equal(stateOf(some, 'scans_1'), 'skipped')
  const rest = main.filter((step) => step !== 'scans_1')
  assert.equal(build({ unlocked: rest, skipped }).current, 'scans_1')
})

test('sem o Deluxe, a trilha acaba nos passos de todos', () => {
  const trail = build({ unlocked: main })
  assert.equal(trail.current, null)
  assert.deepEqual([trail.done, trail.total], [8, 8])
  assert.equal(stateOf(trail, 'bills_1'), 'closed')
})

test('no Deluxe, termina na ligação, quando ela está no ar', () => {
  const unlocked = [...main, 'bills_1', 'loans_1']
  const open = build({ unlocked, deluxe: true, calls: true })
  assert.deepEqual([open.current, open.total], ['calls_1', 11])
  const waiting = build({ unlocked, deluxe: true })
  assert.deepEqual([waiting.current, waiting.total], [null, 10])
  assert.equal(stateOf(waiting, 'calls_1'), 'soon')
})

test('a conquista final pede todos os passos sem Deluxe', () => {
  const { target } = ACHIEVEMENTS.find(({ group }) => group === 'trail')!
  assert.equal(mainStepsDone(main), target)
  assert.equal(mainStepsDone(['bills_1', 'streak_3']), 0)
})

test('as escolhas convivem com o progresso dos guias', () => {
  const saved = { home: 1, [choiceKey('scans_1')]: 1, [choiceKey('hidden')]: 1 }
  assert.deepEqual(trailChoices(saved), { hidden: true, skipped: ['scans_1'] })
  assert.deepEqual(trailChoices(null), { hidden: false, skipped: [] })
})

test('a comemoração leva ao próximo passo só enquanto há trilha', () => {
  const party = (key: TrailStep | 'streak_3', complete = false) =>
    continuesTrail({
      achievements: [
        {
          key: 'trail_8',
          group: 'trail',
          target: 8,
          value: 0,
          unlocked: complete,
          unlockedAt: null,
        },
      ],
      celebrate: { streak: false, achievements: [key] },
      trail: { hidden: false, skipped: [] },
    })
  assert.equal(party('records_1'), true)
  assert.equal(party('streak_3'), false)
  assert.equal(party('alerts_1', true), false)
  assert.equal(party('bills_1', true), true)
})

test('todo passo e toda conquista têm texto nos três idiomas', () => {
  for (const { Trail, Achievements } of Object.values(MESSAGES)) {
    for (const step of TRAIL_STEPS) {
      const group = groupOf(step)
      assert.ok(Trail[group])
      assert.ok(Trail[`${group}_text`])
    }
    for (const { key, group } of ACHIEVEMENTS) {
      assert.ok(Achievements[key])
      assert.ok(Achievements[`how_${group}`])
    }
  }
})
