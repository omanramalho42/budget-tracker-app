import assert from 'node:assert/strict'
import test from 'node:test'

import { authDestination } from '../app/(auth)/auth-destination'
import { planChoiceFrom, planChoicePath, readPlanChoice } from './plan-choice'

test('o plano escolhido na landing sobrevive ao cadastro', () => {
  for (const plan of ['PREMIUM', 'DELUXE'] as const)
    for (const months of [1, 3, 12] as const) {
      const link = new URL(
        `/sign-up?redirect_url=${encodeURIComponent(planChoicePath({ plan, months }))}`,
        'https://exemplo.test',
      )
      const destination = authDestination(Object.fromEntries(link.searchParams))
      assert.deepEqual(planChoiceFrom(destination), { plan, months })
    }
})

test('ignora planos e períodos que não existem', () => {
  assert.equal(readPlanChoice({}), null)
  assert.equal(readPlanChoice({ plano: 'GRANT', meses: '1' }), null)
  assert.equal(readPlanChoice({ plano: 'DELUXE', meses: '2' }), null)
  assert.equal(readPlanChoice({ plano: ['DELUXE'], meses: '1' }), null)
  assert.equal(planChoiceFrom('/wizard?plano=DELUXE&meses=1'), null)
})
