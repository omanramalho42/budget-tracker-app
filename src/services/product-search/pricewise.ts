import { z } from 'zod'

import type { ProductSearchProvider } from './types'

// A API do PriceWise (repositório web-scrapping, pasta pricewise-api). Ela
// pesquisa Amazon Brasil e AliExpress na hora e não informa prazo de entrega.

const responseSchema = z.object({
  candidates: z.array(
    z.object({
      source: z.string(),
      url: z.string().nullable(),
      title: z.string(),
      verdict: z.enum(['exact', 'similar', 'unverified']),
      is_outlier: z.boolean().default(false),
      price: z.object({
        price_amount: z.number().positive(),
        shipping_amount: z.number().nonnegative().nullable(),
        currency: z.string(),
      }),
    }),
  ),
  source_errors: z.array(z.object({ error_type: z.string() })).default([]),
})

const MERCHANTS: Record<string, string> = {
  amazon: 'Amazon',
  aliexpress: 'AliExpress',
}

const isWebUrl = (url: string | null) => /^https?:\/\//i.test(url ?? '')

export const pricewiseProvider = (
  baseUrl: string,
  apiKey: string,
): ProductSearchProvider => ({
  async search({ text, currency, signal }) {
    const response = await fetch(
      `${baseUrl.replace(/\/+$/, '')}/v1/comparisons/evaluate`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-API-Key': apiKey },
        body: JSON.stringify({
          product: { title: text },
          search_by_name: true,
          include_history_candidates: false,
          persist: false,
        }),
        cache: 'no-store',
        signal,
      },
    )
    if (!response.ok) {
      await response.body?.cancel()
      throw new Error(`PriceWise respondeu ${response.status}`)
    }
    const { candidates, source_errors: errors } = responseSchema.parse(
      await response.json(),
    )
    // nenhuma loja respondeu: é falha, e não "não existe"
    if (!candidates.length && errors.some((e) => e.error_type !== 'not_found'))
      throw new Error(`PriceWise sem ofertas: ${errors[0].error_type}`)
    return candidates
      .filter(
        ({ verdict, is_outlier: outlier, price }) =>
          // o "não verificado" pode ser outro produto, e o fora da curva, golpe
          verdict !== 'unverified' && !outlier && price.currency === currency,
      )
      .map(({ source, url, title, price }) => ({
        source: 'pricewise' as const,
        title,
        merchant: MERCHANTS[source] ?? source,
        url: isWebUrl(url) ? url : null,
        imageUrl: null,
        price: price.price_amount,
        shippingCost: price.shipping_amount,
        available: true,
        estimatedDeliveryAt: null,
      }))
  },
})
