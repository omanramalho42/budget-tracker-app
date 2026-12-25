import assert from 'node:assert/strict'
import test from 'node:test'

import { LANGUAGES } from '@/i18n/config'
import { debtorTexts, parseRequest, requestText } from './debtor-messages'
import { asksToLeave } from './lead-gifts'

const token = '1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d'

test('a mensagem pronta leva ao convite, no idioma dela', () => {
  for (const language of LANGUAGES)
    assert.deepEqual(parseRequest(` ${requestText(language, token)}\n`), {
      language,
      code: '1a2b3c4d-5e6f',
    })
  assert.equal(parseRequest('Quero receber o lembrete'), null)
  assert.equal(parseRequest('gastei 30 (1a2b3c4d-5e6f)'), null)
  assert.equal(parseRequest(undefined), null)
})

test('o lembrete não fala em cobrança e ensina como parar', () => {
  for (const language of LANGUAGES) {
    const { reminder } = debtorTexts[language]
    assert.doesNotMatch(reminder, /d[ií]vida|debt|deuda|cobr|pag|pay|owe|\$/i)
    const word = /(\p{Lu}{4,})\.$/u.exec(reminder)?.[1]
    assert.ok(asksToLeave(word), language)
  }
})
