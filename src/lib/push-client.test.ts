import assert from 'node:assert/strict'
import test, { afterEach } from 'node:test'

import { pushPlace, syncSubscription } from './push-client'

const key = Buffer.alloc(65, 7).toString('base64url')
const originalFetch = globalThis.fetch
afterEach(() => {
  globalThis.fetch = originalFetch
})

function browser(options: { known?: boolean; keyByte?: number; none?: boolean }) {
  const calls: string[] = []
  Object.assign(globalThis, { Notification: { permission: 'granted' } })
  globalThis.fetch = (async (_url: string, init: RequestInit) => {
    calls.push(init.method!)
    return init.method === 'PUT'
      ? Response.json({ active: options.known ?? false })
      : new Response(null, { status: 204 })
  }) as typeof fetch
  const current = {
    endpoint: 'https://fcm.googleapis.com/fcm/send/x',
    options: {
      applicationServerKey: new Uint8Array(65).fill(options.keyByte ?? 7)
        .buffer,
    },
    toJSON: () => ({}),
  }
  const worker = {
    pushManager: {
      getSubscription: async () => (options.none ? null : current),
    },
  } as unknown as ServiceWorkerRegistration
  return { calls, worker, current }
}

test('registra de novo o aparelho que o servidor perdeu', async () => {
  const { calls, worker, current } = browser({ known: false })
  assert.equal((await syncSubscription(worker, key)).active, current)
  assert.deepEqual(calls, ['PUT', 'POST'])
})

test('aparelho conhecido não é registrado outra vez', async () => {
  const { calls, worker, current } = browser({ known: true })
  assert.equal((await syncSubscription(worker, key)).active, current)
  assert.deepEqual(calls, ['PUT'])
})

test('servidor fora do ar não vira push desligado', async () => {
  const { worker } = browser({ known: true })
  globalThis.fetch = async () => new Response(null, { status: 503 })
  await assert.rejects(syncSubscription(worker, key))
})

test('push desligado continua desligado', async () => {
  const { calls, worker } = browser({ none: true })
  assert.deepEqual(await syncSubscription(worker, key), {
    active: null,
    stale: null,
  })
  assert.deepEqual(calls, [])
})

test('inscrição feita com outra chave precisa ser refeita', async () => {
  const { calls, worker, current } = browser({ keyByte: 9 })
  assert.equal((await syncSubscription(worker, key)).stale, current)
  assert.deepEqual(calls, [])
})

test('reconhece o app instalado no celular', () => {
  const at = (userAgent: string, installed = true, maxTouchPoints = 5) =>
    pushPlace({ userAgent, maxTouchPoints }, installed)
  assert.equal(at('Mozilla/5.0 (Linux; Android 15) Chrome/140'), 'android-app')
  assert.equal(at('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0)'), 'ios-app')
  assert.equal(at('Mozilla/5.0 (Macintosh; Intel Mac OS X)'), 'ios-app')
  assert.equal(at('Mozilla/5.0 (Macintosh; Intel Mac OS X)', true, 0), 'browser')
  assert.equal(at('Mozilla/5.0 (Linux; Android 15)', false), 'browser')
})
