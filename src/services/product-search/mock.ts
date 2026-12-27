import type { ProductSearchProvider } from './types'

const DAY_MS = 86_400_000

// frete e prazo variam para exercitar os avisos de atraso e de falta de dado
const STORES = [
  { merchant: 'Loja Exemplo A', factor: 1, shipping: 0, days: 3 },
  { merchant: 'Loja Exemplo B', factor: 0.85, shipping: 14.9, days: 8 },
  { merchant: 'Loja Exemplo C', factor: 0.7, shipping: 9.9, days: 25 },
  { merchant: 'Loja Exemplo D', factor: 0.92, shipping: null, days: null },
]

/** Preço inventado, mas sempre o mesmo para o mesmo nome. */
function basePrice(text: string) {
  let hash = 0
  for (const char of text.toLowerCase())
    hash = (hash * 31 + char.charCodeAt(0)) % 9973
  return 40 + (hash % 260)
}

/** Ofertas de mentira, para desenvolver sem rede. Nunca vale em produção. */
export const mockProvider = (
  now = () => new Date(),
): ProductSearchProvider => ({
  async search({ text }) {
    const price = basePrice(text)
    const today = Math.floor(now().getTime() / DAY_MS) * DAY_MS
    return STORES.map(({ merchant, factor, shipping, days }) => ({
      source: 'mock' as const,
      title: text,
      merchant,
      url: null,
      imageUrl: null,
      price: Math.round(price * factor * 100) / 100,
      shippingCost: shipping,
      available: true,
      estimatedDeliveryAt:
        days === null ? null : new Date(today + days * DAY_MS),
    }))
  },
})
