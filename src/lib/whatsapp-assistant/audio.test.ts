import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  audioFileName,
  audioTypes,
  baseMediaType,
  cleanTranscript,
} from './audio'

test('reconhece a mensagem de voz com ou sem o codec no tipo', () => {
  for (const type of ['audio/ogg', 'audio/ogg; codecs=opus', 'Audio/OGG']) {
    assert.ok(audioTypes.has(baseMediaType(type)))
    assert.equal(audioFileName(baseMediaType(type)), 'audio.ogg')
  }
})

test('recusa formatos que a OpenAI não transcreve', () => {
  assert.ok(!audioTypes.has(baseMediaType('audio/amr')))
  assert.ok(!audioTypes.has(baseMediaType(undefined)))
})

test('limpa o texto ouvido e descarta áudio sem fala', () => {
  assert.equal(
    cleanTranscript('  Ei Budge,\n gastei  25 reais. '),
    'Ei Budge, gastei 25 reais.',
  )
  assert.equal(cleanTranscript(' ... '), null)
  assert.equal(cleanTranscript(''), null)
})
