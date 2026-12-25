import assert from 'node:assert/strict'
import { test } from 'node:test'

import { liveStatus } from './call-status'

test('sem pergunta, ele fala ou escuta', () => {
  assert.equal(
    liveStatus({ now: 9000, loudAt: 0, waiting: false }),
    'listening',
  )
  assert.equal(
    liveStatus({ now: 9000, loudAt: 8800, waiting: false }),
    'speaking',
  )
  assert.equal(
    liveStatus({ now: 9000, loudAt: 8000, waiting: false }),
    'listening',
  )
})

test('a pergunta passa por pensar, responder, pronto e volta a ouvir', () => {
  const answered = { answeredAt: 10_000, waiting: false }
  assert.equal(liveStatus({ now: 9000, loudAt: 0, waiting: true }), 'thinking')
  // a resposta chegou, mas a voz ainda não começou
  assert.equal(
    liveStatus({ now: 10_400, loudAt: 7000, ...answered }),
    'thinking',
  )
  assert.equal(
    liveStatus({ now: 12_000, loudAt: 11_950, ...answered }),
    'answering',
  )
  // pausa entre duas frases
  assert.equal(
    liveStatus({ now: 12_700, loudAt: 11_950, ...answered }),
    'answering',
  )
  assert.equal(
    liveStatus({ now: 13_500, loudAt: 11_950, ...answered }),
    'ready',
  )
  assert.equal(
    liveStatus({ now: 16_000, loudAt: 11_950, ...answered }),
    'listening',
  )
})

test('ele não fica pensando para sempre se a voz não vier', () => {
  assert.equal(
    liveStatus({ now: 16_000, loudAt: 0, answeredAt: 10_000, waiting: false }),
    'listening',
  )
})
