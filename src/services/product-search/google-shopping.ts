import { z } from 'zod'

import { withoutRepeats } from './distinct'
import type { ProductSearchProvider } from './types'

// Google Shopping pela SerpApi (https://serpapi.com/google-shopping-api). Uma
// chamada por item, com lojas do Brasil e preços em reais.

const responseSchema = z.object({
  error: z.string().optional(),
  shopping_results: z
    .array(
      z.object({
        title: z.string(),
        source: z.string().default('Google Shopping'),
        product_link: z.string().nullish(),
        thumbnail: z.string().nullish(),
        price: z.string().default(''),
        extracted_price: z.number().nullish(),
        delivery: z.string().nullish(),
        /** "usado" ou "recondicionado"; não vem em produto novo. */
        second_hand_condition: z.string().nullish(),
        /** Só em preço por mês, que não é o total. */
        installment: z.unknown(),
      }),
    )
    .default([]),
})

/** O Google ordena por relevância; daí para baixo já aparece outra coisa. */
const MOST_RELEVANT = 12
/** Muito abaixo do preço comum costuma ser acessório, peça ou golpe. */
const LOWEST_SHARE = 0.4

function median(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b)
  const middle = sorted.length >> 1
  return sorted.length % 2
    ? sorted[middle]
    : (sorted[middle - 1] + sorted[middle]) / 2
}

export const googleShoppingProvider = (
  apiKey: string,
): ProductSearchProvider => ({
  async search({ text, currency, signal }) {
    // as lojas daqui só vendem em reais: não gasta uma busca à toa
    if (currency !== 'BRL') return []
    const params = new URLSearchParams({
      engine: 'google_shopping',
      q: text,
      gl: 'br',
      hl: 'pt-br',
      google_domain: 'google.com.br',
      api_key: apiKey,
    })
    const response = await fetch(`https://serpapi.com/search.json?${params}`, {
      cache: 'no-store',
      signal,
    })
    if (!response.ok) {
      await response.body?.cancel()
      // 401: chave errada; 429: acabaram as buscas do plano
      throw new Error(`SerpApi respondeu ${response.status}`)
    }
    const { error, shopping_results: results } = responseSchema.parse(
      await response.json(),
    )
    // "nada encontrado" também chega como erro
    if (error && !/any results/i.test(error))
      throw new Error(`SerpApi sem ofertas: ${error}`)

    const fresh = results.flatMap((result) => {
      const price = result.extracted_price
      return price &&
        price > 0 &&
        result.price.trim().startsWith('R$') &&
        !result.installment &&
        !result.second_hand_condition
        ? [{ ...result, merchant: result.source, price }]
        : []
    })
    const offers = withoutRepeats(fresh).slice(0, MOST_RELEVANT)
    if (!offers.length) return []
    const lowest = median(offers.map(({ price }) => price)) * LOWEST_SHARE
    return offers
      .filter(({ price }) => price >= lowest)
      .map(
        ({
          title,
          merchant,
          product_link: link,
          thumbnail,
          price,
          delivery,
        }) => ({
          source: 'google-shopping' as const,
          title,
          merchant,
          url: link && /^https?:\/\//i.test(link) ? link : null,
          imageUrl:
            thumbnail && /^https:\/\//i.test(thumbnail) ? thumbnail : null,
          price,
          // "grátis acima de R$ 99" não garante o frete deste item
          shippingCost: /^(frete|entrega) gr[áa]tis$/i.test(
            delivery?.trim() ?? '',
          )
            ? 0
            : null,
          available: true,
          estimatedDeliveryAt: null,
        }),
      )
  },
})
