import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { test } from 'node:test'

import {
  callGreeting,
  callInstructions,
  dayTalkInstructions,
  followCall,
  type CallSocket,
} from './call-script'
import { dayAhead } from './day-recap'

function fakeSocket() {
  const events = new EventEmitter()
  const sent: string[] = []
  let closed = 0
  const socket = {
    on: events.on.bind(events),
    send: ({ content }: { content: string }) => sent.push(content),
    close: () => {
      closed++
      events.emit('close')
    },
  } as unknown as CallSocket
  return { socket, sent, emit: events.emit.bind(events), closed: () => closed }
}
const times = { ringMs: 20, watchMs: 60 }

test('fala só depois de atender, e uma vez', async () => {
  const { socket, sent, emit, closed } = fakeSocket()
  const call = followCall(socket, 'oi', times)
  assert.deepEqual(sent, [])
  emit('transport.answered')
  emit('transport.answered')
  assert.deepEqual(sent, ['oi'])
  emit('session.closed', { usage: { seconds: 12 } })
  assert.deepEqual(await call, { status: 'answered', seconds: 12 })
  assert.equal(closed(), 1)
})

test('desiste se ninguém atende', async () => {
  const { socket, sent } = fakeSocket()
  assert.deepEqual(await followCall(socket, 'oi', times), {
    status: 'missed',
    rang: false,
  })
  assert.deepEqual(sent, [])
})

test('separa o telefone que tocou do que nem chamou', async () => {
  const { socket, emit } = fakeSocket()
  const call = followCall(socket, 'oi', times)
  emit('transport.ringing')
  assert.deepEqual(await call, { status: 'missed', rang: true })
})

test('quem ainda está falando fica para encerrar depois', async () => {
  const { socket, emit } = fakeSocket()
  const call = followCall(socket, 'oi', times)
  emit('transport.answered')
  assert.deepEqual(await call, { status: 'answered', seconds: null })
})

test('guarda o motivo da falha', async () => {
  const { socket, emit } = fakeSocket()
  const call = followCall(socket, 'oi', times)
  emit('transport.failed', { error: { code: 'trunk_rejected' } })
  assert.deepEqual(await call, { status: 'failed', error: 'trunk_rejected' })
})

test('a abertura diz que é IA e não revela a conta', () => {
  for (const language of ['pt', 'en', 'es'] as const) {
    const greeting = callGreeting(language, 'Ana')
    assert.match(greeting, /inteligência artificial|AI voice|inteligencia/)
    assert.match(greeting, /Ana/)
  }
  const day = {
    hoje: '2026-12-25',
    lancamentos_de_hoje: null,
    ...dayAhead([], '2026-12-25'),
  }
  const text = callInstructions('pt', 'Ana', day)
  assert.match(text, /Depois de confirmar a identidade/)
  assert.match(text, /total_gasto/)
  assert.match(text, /atrasados.*amanha/)
  assert.match(text, /Nunca conclua que uma conta foi paga/)
  assert.ok(text.endsWith(`Dados de hoje: ${JSON.stringify(day)}`))
})

test('a conversa só abre os dados depois de confirmar quem é', () => {
  const day = {
    hoje: '2026-12-25',
    lancamentos_de_hoje: null,
    ...dayAhead([], '2026-12-25'),
  }
  const text = dayTalkInstructions('pt', 'Ana', day)
  assert.match(text, /confirme que fala com Ana uma única vez/)
  assert.match(text, /Antes disso, não diga nomes de contas/)
  assert.ok(text.endsWith(`Dados de hoje: ${JSON.stringify(day)}`))
})

test('ouvindo até o fim, guarda a conversa e pede a despedida antes', async () => {
  const { socket, emit, sent } = fakeSocket()
  let heard: unknown
  const call = followCall(socket, 'oi', {
    ringMs: 20,
    watchMs: 40,
    listening: {
      onTurns: (turns) => {
        heard = turns
      },
      wrapUp: { afterMs: 10, content: 'tchau' },
    },
  })
  emit('transport.answered')
  emit('session.output_transcript.delta', { delta: 'O que você gastou?' })
  emit('session.input_transcript.delta', { delta: 'Vinte no ' })
  emit('session.input_transcript.delta', { delta: 'mercado.' })
  assert.deepEqual(await call, { status: 'answered', seconds: null })
  assert.deepEqual(heard, [
    { role: 'assistant', content: 'O que você gastou?' },
    { role: 'user', content: 'Vinte no mercado.' },
  ])
  assert.deepEqual(sent, ['oi', 'tchau'])
})
