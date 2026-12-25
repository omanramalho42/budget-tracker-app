import assert from 'node:assert/strict'
import test from 'node:test'

import { smsText } from './sms-text'

test('o SMS sai sem acentos nem símbolos que o encarecem', () => {
  assert.equal(
    smsText('Olá, João! Já está combinado?'),
    'Ola, Joao! Ja esta combinado?',
  )
  assert.equal(smsText('¿Listo, Ñandú 🎉?'), '¿Listo, Nandu ?')
})
