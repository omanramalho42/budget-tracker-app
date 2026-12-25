import assert from 'node:assert/strict'
import test from 'node:test'

import { ReminderSchema } from '../schema/reminder'
import { parsePhone } from './lead-gifts'
import { caretAfter, maskPhone, type PhoneCountry } from './phone-mask'

const type = (keys: string, country: PhoneCountry) =>
  Array.from(keys).reduce(
    (now, key) => maskPhone(now.text + key, now.country, now.text),
    { country, text: '', value: '' },
  )

test('aplica a máscara do país e guarda o código dele', () => {
  assert.deepEqual(type('85999998888', 'BR'), {
    country: 'BR',
    text: '(85) 99999-8888',
    value: '+5585999998888',
  })
  assert.equal(type('912345678', 'PT').value, '+351912345678')
  // o zero que só se disca dentro do país não vai no número
  assert.equal(type('07911123456', 'GB').value, '+447911123456')
  assert.ok(parsePhone(type('85999998888', 'BR').value, 'BR'))
})

test('número com o código do país troca o país', () => {
  for (const typed of ['+351 912 345 678', '00351912345678'])
    assert.deepEqual(maskPhone(typed, 'BR'), {
      country: 'PT',
      text: '912 345 678',
      value: '+351912345678',
    })
  assert.equal(type('+351912345678', 'BR').value, '+351912345678')
  assert.equal(maskPhone('5585999998888', 'BR').value, '+5585999998888')
  assert.equal(maskPhone('+5585999998888', 'US').text, '(85) 99999-8888')
})

test('dá para apagar tudo, e trocar de país mantém os dígitos', () => {
  let now = type('85999998888', 'BR')
  for (let i = 0; i < 11 && now.text; i++)
    now = maskPhone(now.text.slice(0, -1), now.country, now.text)
  assert.deepEqual(now, { country: 'BR', text: '', value: '' })
  assert.equal(maskPhone('(85) 99999-8888', 'PT').country, 'PT')
})

test('o cursor continua depois do mesmo dígito', () => {
  assert.equal(caretAfter('(85) 9999-8888', 14, '(85) 9999-8888'), null)
  assert.equal(caretAfter('(85) 799999-8888', 6, '(85) 79999-98888'), 6)
})

test('número salvo de outro país abre com a máscara dele', () => {
  assert.deepEqual(maskPhone('+447400123456', 'BR'), {
    country: 'GB',
    text: '07400 123456',
    value: '+447400123456',
  })
  assert.equal(type('+447400123456', 'BR').value, '+447400123456')
})

test('número incompleto não é salvo', () => {
  const { phone } = ReminderSchema.shape
  for (const typed of ['+', '00'])
    assert.ok(!phone.safeParse(maskPhone(typed, 'BR').value).success)
  assert.ok(!phone.safeParse(maskPhone('91234', 'PT').value).success)
  for (const value of ['', '+351912345678', '+5585999998888', '85999998888'])
    assert.ok(phone.safeParse(value).success, value)
})
