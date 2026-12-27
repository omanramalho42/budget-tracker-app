import type { ProductOffer } from './types'

/** Igual para títulos que só mudam em acento, maiúscula, pontuação ou ordem. */
const key = (text: string) =>
  (
    text
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .match(/[a-z0-9]+/g) ?? [text]
  )
    .sort()
    .join(' ')

type Listed = Pick<ProductOffer, 'title' | 'merchant' | 'price'>

/**
 * Um anúncio por produto em cada loja, o mais barato. As lojas anunciam o mesmo
 * produto várias vezes, uma para cada cor ou modelo.
 */
export function withoutRepeats<T extends Listed>(offers: T[]): T[] {
  const best = new Map<string, T>()
  for (const offer of offers) {
    const id = `${key(offer.merchant)}|${key(offer.title)}`
    const seen = best.get(id)
    // trocar o valor mantém a posição de quem chegou primeiro
    if (!seen || offer.price < seen.price) best.set(id, offer)
  }
  return [...best.values()]
}

/**
 * Até `count` ofertas, na ordem recebida, dando a vez a produtos e lojas que
 * ainda não apareceram. O mesmo produto em outra loja só completa a lista.
 */
export function pickVaried<T extends Listed>(offers: T[], count: number): T[] {
  const left = withoutRepeats(offers)
  const products = new Map<string, number>()
  const stores = new Map<string, number>()
  const picked = new Set<T>()
  while (picked.size < count && left.length) {
    const repeats = left.map(
      ({ title, merchant }) =>
        // repetir o produto pesa mais que repetir a loja
        (products.get(key(title)) ?? 0) * 100 +
        (stores.get(key(merchant)) ?? 0),
    )
    const [offer] = left.splice(repeats.indexOf(Math.min(...repeats)), 1)
    products.set(key(offer.title), (products.get(key(offer.title)) ?? 0) + 1)
    stores.set(key(offer.merchant), (stores.get(key(offer.merchant)) ?? 0) + 1)
    picked.add(offer)
  }
  return offers.filter((offer) => picked.has(offer))
}
