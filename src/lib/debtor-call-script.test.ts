import assert from 'node:assert/strict'
import test from 'node:test'

import {
  debtorCallGreeting,
  debtorCallInstructions,
} from './debtor-call-script'

test('a abertura diz que a voz é de IA e não revela o combinado', () => {
  assert.match(debtorCallGreeting('pt'), /inteligência artificial/)
  assert.match(debtorCallGreeting('en'), /AI voice/)
  assert.match(debtorCallGreeting('es'), /inteligencia artificial/)
})

test('o nome de quem convidou vai como dado, no fim', () => {
  assert.match(debtorCallInstructions('pt', 'Ana'), /O combinado é com: "Ana"$/)
})
