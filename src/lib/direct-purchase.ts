// Itens de uma compra registrada à mão ou pela nota. São eles que contam o preço
// de cada produto em cada loja. É cálculo puro, para poder ser testado.
import type { TransactionItemSchemaType } from '@/schema/transaction'

type Item = TransactionItemSchemaType

const cents = (value: number) => Math.round(value * 100)

/**
 * Os itens da nota ou, sem ela, o próprio produto. `chosen` é o item que a
 * pessoa está guardando: se ela corrigiu o valor lido, vale o que ela digitou.
 */
export function purchaseItems(
  title: string,
  price: number,
  scanned: Item[],
  chosen: number,
): Item[] {
  if (!scanned.length)
    return [{ name: title, quantity: 1, unitPrice: price, totalPrice: price }]
  return scanned.map((item, index) =>
    index === chosen && cents(item.totalPrice) !== cents(price)
      ? {
          ...item,
          totalPrice: price,
          unitPrice: cents(price / (item.quantity || 1)) / 100,
        }
      : item,
  )
}

const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()

/** O mesmo produto entre os que a pessoa já comprou naquela empresa. */
export const sameProduct = <T extends { name: string }>(
  products: T[],
  title: string,
) => {
  const name = plain(title)
  return name
    ? products.find((product) => plain(product.name) === name)
    : undefined
}
