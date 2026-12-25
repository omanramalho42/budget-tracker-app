import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  isReceiptPhoto,
  matchesReceipt,
  receiptPhotoAt,
  whatsappMessageOf,
} from './receipt-photos'

const photo = 'https://res.cloudinary.com/demo/image/upload/v1/receipts/a.webp'
const entry = {
  description: 'Compras no mercado',
  sourceRefLabel: 'SUPER MERCADINHOS SAO LUIZ',
  amount: 12.63,
  category: { name: 'Sem categoria' },
  items: [{ name: 'Pão carioca' }],
}

test('acha a nota pela loja, pelo produto ou pelo valor', () => {
  for (const search of ['são luiz', 'a nota do São Luiz', 'PAO', null, 'nota'])
    assert.equal(matchesReceipt(entry, { search }), true, String(search))
  assert.equal(matchesReceipt(entry, { search: 'uber' }), false)
  assert.equal(matchesReceipt(entry, { search: 'são paulo' }), false)
  assert.equal(matchesReceipt(entry, { amount: 12.63 }), true)
  assert.equal(matchesReceipt(entry, { amount: 12.6 }), false)
})

test('só aceita fotos guardadas pelo app', () => {
  assert.equal(isReceiptPhoto(photo), true)
  for (const url of [
    null,
    '',
    'nota.jpg',
    'http://res.cloudinary.com/demo/image/upload/a.jpg',
    'https://res.cloudinary.com.example.com/demo/image/upload/a.jpg',
    'https://example.com/image/upload/a.jpg',
  ])
    assert.equal(isReceiptPhoto(url), false, String(url))
})

test('converte para JPG sem perder a página do PDF', () => {
  assert.equal(
    receiptPhotoAt(photo, 800),
    'https://res.cloudinary.com/demo/image/upload/c_limit,f_jpg,q_auto,w_800/v1/receipts/a.webp',
  )
  const page = 'https://res.cloudinary.com/demo/image/upload/pg_2/v1/invoices/a.jpg'
  assert.equal(receiptPhotoAt(page, 800), page)
})

test('parcelas e faturas levam à mensagem de origem', () => {
  const sid = `MM${'a1'.repeat(16)}`
  assert.equal(whatsappMessageOf(`whatsapp:${sid}`), sid)
  assert.equal(whatsappMessageOf(`whatsapp:${sid}:parcela-2`), sid)
  assert.equal(whatsappMessageOf(`whatsapp:${sid}:0`), sid)
  assert.equal(whatsappMessageOf(`${sid}`), null)
  assert.equal(whatsappMessageOf(null), null)
})
