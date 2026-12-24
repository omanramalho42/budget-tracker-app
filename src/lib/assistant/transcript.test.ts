import assert from 'node:assert/strict'
import test from 'node:test'

import {
  appendDelta,
  splitForSpeech,
  trimToQuestion,
  type Turn,
} from './transcript'

test('junta os pedaços da mesma fala e separa quem fala', () => {
  let turns: Turn[] = []
  turns = appendDelta(turns, 'user', ' Quanto', 0)
  turns = appendDelta(turns, 'user', ' gastei?', 0)
  turns = appendDelta(turns, 'assistant', 'Deixa eu ver.', 0)
  assert.deepEqual(turns, [
    { role: 'user', content: 'Quanto gastei?' },
    { role: 'assistant', content: 'Deixa eu ver.' },
  ])
})

test('uma fala já gravada não muda: o resto começa outra', () => {
  const saved: Turn[] = [{ role: 'user', content: 'Quanto gastei' }]
  assert.deepEqual(appendDelta(saved, 'user', ' em maio?', 1), [
    ...saved,
    { role: 'user', content: 'em maio?' },
  ])
  assert.deepEqual(appendDelta(saved, 'user', ' ', 1), saved)
})

test('divide a resposta no fim das frases, sem perder texto', () => {
  assert.deepEqual(splitForSpeech('Curta.'), ['Curta.'])
  assert.deepEqual(splitForSpeech('   '), [])
  const text = Array.from(
    { length: 60 },
    (_, i) => `Esta é a frase ${i}.`,
  ).join(' ')
  const parts = splitForSpeech(text, 200)
  assert.ok(parts.every((part) => part.length <= 200 && part.endsWith('.')))
  assert.equal(parts.join(' '), text)
  // sem espaço nenhum, corta no limite em vez de travar
  assert.equal(splitForSpeech('a'.repeat(450), 200).join(''), 'a'.repeat(450))
})

test('o Claude recebe da primeira à última mensagem da pessoa', () => {
  const user = (content: string): Turn => ({ role: 'user', content })
  const monny = (content: string): Turn => ({ role: 'assistant', content })
  assert.deepEqual(
    trimToQuestion([
      monny('Olá!'),
      user('a'),
      monny('b'),
      user('c'),
      monny('d'),
    ]),
    [user('a'), monny('b'), user('c')],
  )
  assert.deepEqual(trimToQuestion([monny('Olá!')]), [])
})
