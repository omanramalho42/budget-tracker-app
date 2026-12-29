import assert from 'node:assert/strict'
import { test } from 'node:test'

import { TEXTS } from './texts'
import { deservesTooLargeReply, tooLargeMessageSid } from './too-large'

const sid = `MM${'a1'.repeat(16)}`
const payload = (data: object) => JSON.stringify(data)

test('acha a mensagem do arquivo grande demais no aviso do Twilio', () => {
  for (const code of ['11751', 11751])
    assert.equal(
      tooLargeMessageSid(payload({ error_code: code, resource_sid: sid })),
      sid,
    )
  for (const other of [
    undefined,
    '',
    'null',
    'texto',
    payload({ error_code: '11200', resource_sid: sid }),
    payload({ error_code: '11751', resource_sid: `CA${'a1'.repeat(16)}` }),
    payload({ error_code: '11751', resource_sid: '../Accounts' }),
    payload({ error_code: '11751' }),
  ])
    assert.equal(tooLargeMessageSid(other), null, other)
})

test('responde só ao que acabou de chegar no nosso número', () => {
  const now = Date.parse('2026-12-29T18:33:00Z')
  const bot = 'whatsapp:+14155238886'
  const message = {
    direction: 'inbound',
    to: bot,
    dateCreated: new Date('2026-12-29T18:32:04Z'),
  }
  const check = (change: Partial<typeof message>) =>
    deservesTooLargeReply({ ...message, ...change }, bot, now)
  assert.equal(check({}), true)
  assert.equal(check({ direction: 'outbound-api' }), false)
  assert.equal(check({ to: 'whatsapp:+14150000000' }), false)
  assert.equal(check({ dateCreated: new Date('2026-12-29T17:00:00Z') }), false)
})

test('o aviso de arquivo grande leva ao app em todos os idiomas', () => {
  const link = 'https://exemplo.com/?importar=fatura'
  for (const [language, t] of Object.entries(TEXTS)) {
    const text = t.fileTooLarge(link)
    assert.ok(text.includes(link) && text.includes('15'), language)
  }
})
