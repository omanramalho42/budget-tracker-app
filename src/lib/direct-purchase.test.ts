import assert from 'node:assert/strict'
import { test } from 'node:test'

import { AddPurchaseSchema } from '@/schema/direct-purchase'

import { purchaseItems, sameProduct } from './direct-purchase'

test('sem nota, o próprio produto conta o preço', () => {
  assert.deepEqual(purchaseItems('Geladeira', 2500, [], 0), [
    { name: 'Geladeira', quantity: 1, unitPrice: 2500, totalPrice: 2500 },
  ])
})

test('com a nota, valem os itens lidos e a correção de quem comprou', () => {
  const scanned = [
    { name: 'TV 50', quantity: 1, unitPrice: 2000, totalPrice: 2000 },
    { name: 'CABO HDMI', quantity: 2, unitPrice: 20, totalPrice: 40 },
  ]
  assert.deepEqual(purchaseItems('TV da sala', 2000, scanned, 0), scanned)
  const fixed = purchaseItems('Cabo', 50, scanned, 1)
  assert.deepEqual(fixed[0], scanned[0])
  assert.equal(fixed[1].unitPrice, 25)
  assert.equal(fixed[1].totalPrice, 50)
  // o nome da nota é o que casa com as outras compras
  assert.equal(fixed[1].name, 'CABO HDMI')
})

test('acha o mesmo produto sem diferenciar acentos e caixa', () => {
  const products = [{ name: 'CAFÉ PILÃO 500G' }]
  assert.equal(sameProduct(products, 'cafe pilao 500g'), products[0])
  assert.equal(sameProduct(products, 'cafe'), undefined)
  assert.equal(sameProduct(products, ''), undefined)
})

test('o CNPJ é opcional, mas precisa existir de verdade', () => {
  const input = {
    title: 'TV',
    description: '',
    price: 10,
    total: 10,
    date: '2026-12-28',
    merchant: '',
    cnpj: '',
    category: '',
    accountId: null,
    warrantyMonths: 12,
    record: true,
    items: [],
    invoiceUrl: null,
  }
  assert.ok(AddPurchaseSchema.safeParse(input).success)
  assert.ok(
    AddPurchaseSchema.safeParse({ ...input, cnpj: '11.222.333/0001-81' })
      .success,
  )
  assert.equal(
    AddPurchaseSchema.safeParse({ ...input, cnpj: '11.222.333/0001-80' })
      .success,
    false,
  )
})
