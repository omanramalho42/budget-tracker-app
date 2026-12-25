import assert from 'node:assert/strict'
import test from 'node:test'

import { toCsv } from './csv'

test('separa as colunas e protege aspas e vírgulas', () => {
  assert.equal(
    toCsv([
      ['email', 'nota'],
      ['a"b,c@x.com', 42],
    ]),
    '\uFEFF"email","nota"\r\n"a""b,c@x.com","42"\r\n',
  )
})

test('um email não vira fórmula na planilha', () => {
  assert.match(toCsv([['=1+1@x.com']]), /"'=1\+1@x\.com"/)
  assert.match(toCsv([['+a@x.com']]), /"'\+a@x\.com"/)
})
