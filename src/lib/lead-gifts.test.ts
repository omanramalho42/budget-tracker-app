import assert from 'node:assert/strict'
import { statSync } from 'node:fs'
import test from 'node:test'

import {
  asksForEbook,
  asksToLeave,
  dialable,
  leadFiles,
  leadTexts,
  parsePhone,
  phoneVariants,
} from './lead-gifts'

test('entende o celular como a pessoa costuma escrever', () => {
  for (const typed of [
    '(11) 91234-5678',
    '011 91234 5678',
    '55 11 91234-5678',
    '+55 11 91234-5678',
    '0055 11 91234 5678',
  ])
    assert.equal(parsePhone(typed, 'BR'), '+5511912345678', typed)
  assert.equal(parsePhone('+351 912 345 678', 'BR'), '+351912345678')
  assert.equal(parsePhone('+351 912 345 678', 'PT'), '+351912345678')
  // DDD 55, no Rio Grande do Sul
  assert.equal(parsePhone('55 91234-5678', 'BR'), '+5555912345678')
})

test('recusa o que não é celular ou não diz o país', () => {
  for (const typed of ['', '91234-5678', '(11) 3123-4567', 'abc', '+55 11 1'])
    assert.equal(parsePhone(typed, 'BR'), null, typed)
  assert.equal(parsePhone('912 345 678', 'PT'), null)
})

test('acha o número do Brasil com ou sem o nono dígito', () => {
  const both = ['+5585999998888', '+558599998888']
  assert.deepEqual(phoneVariants(both[0]), both)
  assert.deepEqual(phoneVariants(both[1]), both)
  assert.deepEqual(phoneVariants('+351912345678'), ['+351912345678'])
})

test('devolve o nono dígito só ao celular do Brasil', () => {
  assert.equal(dialable('+558599998888'), '+5585999998888')
  assert.equal(dialable('+5585999998888'), '+5585999998888')
  assert.equal(dialable('+558533334444'), '+558533334444')
  assert.equal(dialable('+351912345678'), '+351912345678')
})

test('reconhece o pedido do ebook sem confundir com outras mensagens', () => {
  assert.equal(asksForEbook('Quero meu ebook'), 'pt')
  assert.equal(asksForEbook(' quero meu E-book! '), 'pt')
  assert.equal(asksForEbook('I want my ebook'), 'en')
  assert.equal(asksForEbook('Quiero mi ebook'), 'es')
  assert.equal(asksForEbook('gastei 30 no ebook'), null)
  assert.equal(asksForEbook(undefined), null)
  assert.ok(asksToLeave('SAIR.'))
  assert.ok(!asksToLeave('vou sair e gastei 20'))
})

test('os textos e os arquivos cabem nos limites do WhatsApp', () => {
  for (const { message, footer, download, plans } of Object.values(leadTexts)) {
    assert.ok(message.length <= 1024)
    assert.ok(footer.length <= 60)
    for (const title of [download, plans]) assert.ok(title.length <= 20, title)
  }
  for (const file of [leadFiles.trailer, leadFiles.ebook])
    assert.ok(statSync('public' + file).size < 16 * 1024 * 1024, file)
})
