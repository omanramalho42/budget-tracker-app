// Cotação dos produtos de uma loja, pelas compras da pessoa. É cálculo puro
// (sem rede nem banco), para poder ser testado.

export type BoughtItem = {
  name: string
  unitPrice: number
  quantity: number
  unit: string | null
  size: string | null
  /** AAAA-MM-DD */
  date: string
}

export type ProductQuote = {
  key: string
  name: string
  unit: string | null
  /** Um preço por dia, do mais antigo para o mais novo. */
  points: { date: string; price: number }[]
  price: number
  /** Diferença para a compra anterior, em reais e em %; null na primeira. */
  change: { amount: number; percent: number } | null
  /** Diferença para a primeira compra; null sem histórico. */
  total: { amount: number; percent: number } | null
}

const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()

const cents = (value: number) => Math.round(value * 100) / 100

const difference = (from: number, to: number) => ({
  amount: cents(to - from),
  percent: Math.round((to / from - 1) * 1000) / 10,
})

/**
 * Junta as compras do mesmo produto e calcula quanto o preço mudou. Quem mais
 * mudou vem antes. Itens de graça ou sem nome não têm cotação.
 */
export function quoteProducts(items: BoughtItem[]): ProductQuote[] {
  const products = new Map<string, BoughtItem[]>()
  for (const item of items) {
    const name = plain(item.name)
    if (!name || !(item.unitPrice > 0)) continue
    // 1 kg e um pacote de 500 g não têm o mesmo preço
    const key = [name, item.unit ?? 'un', plain(item.size ?? '')].join('|')
    products.set(key, [...(products.get(key) ?? []), item])
  }
  return Array.from(products, ([key, bought]) => {
    const days = new Map<string, { paid: number; quantity: number }>()
    for (const { date, unitPrice, quantity } of bought) {
      const day = days.get(date) ?? { paid: 0, quantity: 0 }
      const weight = quantity > 0 ? quantity : 1
      day.paid += unitPrice * weight
      day.quantity += weight
      days.set(date, day)
    }
    const points = Array.from(days, ([date, { paid, quantity }]) => ({
      date,
      price: cents(paid / quantity),
    })).sort((a, b) => a.date.localeCompare(b.date))
    const last = points[points.length - 1]
    const previous = points[points.length - 2]
    const latest = bought.reduce((a, b) => (b.date > a.date ? b : a))
    return {
      key,
      name: latest.name,
      unit: latest.unit,
      points,
      price: last.price,
      change: previous?.price ? difference(previous.price, last.price) : null,
      total:
        previous && points[0].price
          ? difference(points[0].price, last.price)
          : null,
    }
  })
    .filter(({ price }) => price > 0)
    .sort(
      (a, b) =>
        Math.abs(b.change?.percent ?? 0) - Math.abs(a.change?.percent ?? 0) ||
        Number(b.change !== null) - Number(a.change !== null) ||
        a.name.localeCompare(b.name),
    )
}
