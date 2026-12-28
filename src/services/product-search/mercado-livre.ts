import { z } from 'zod'

import type { ProductSearchProvider } from './types'

// Catálogo do Mercado Livre pela API oficial
// (https://developers.mercadolivre.com.br/pt_br/buscador-de-produtos). A busca
// de anúncios (/sites/MLB/search) responde 403 para aplicativos comuns; a do
// catálogo funciona com o token do próprio app, sem login de ninguém.

const API = 'https://api.mercadolibre.com'
/** Cada produto pede mais uma consulta, para saber o preço. */
const MAX_PRODUCTS = 8
/** Renova antes de vencer, para não falhar no meio de uma busca. */
const TOKEN_MARGIN_MS = 5 * 60_000

const tokenSchema = z.object({
  access_token: z.string(),
  expires_in: z.number(),
})
const productsSchema = z.object({
  results: z
    .array(
      z.object({
        id: z.string(),
        name: z.string(),
        pictures: z
          .array(z.object({ url: z.string().nullish() }))
          .nullish()
          .transform((pictures) => pictures ?? []),
      }),
    )
    .default([]),
})
const listingsSchema = z.object({
  results: z
    .array(
      z.object({
        price: z.number().nullish(),
        currency_id: z.string().nullish(),
        condition: z.string().nullish(),
        shipping: z.object({ free_shipping: z.boolean().nullish() }).nullish(),
      }),
    )
    .default([]),
})

let token: { id: string; value: string; expiresAt: number } | null = null

/** Token do aplicativo, guardado até perto de vencer. */
async function accessToken(id: string, secret: string, signal?: AbortSignal) {
  if (token && token.id === id && token.expiresAt > Date.now())
    return token.value
  const response = await fetch(`${API}/oauth/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'client_credentials',
      client_id: id,
      client_secret: secret,
    }).toString(),
    cache: 'no-store',
    signal,
  })
  if (!response.ok) {
    await response.body?.cancel()
    throw new Error(`Mercado Livre recusou o acesso (${response.status})`)
  }
  const { access_token: value, expires_in: seconds } = tokenSchema.parse(
    await response.json(),
  )
  token = {
    id,
    value,
    expiresAt: Date.now() + seconds * 1000 - TOKEN_MARGIN_MS,
  }
  return value
}

export const mercadoLivreProvider = (
  clientId: string,
  clientSecret: string,
): ProductSearchProvider => ({
  async search({ text, currency, signal }) {
    if (currency !== 'BRL') return []
    const bearer = await accessToken(clientId, clientSecret, signal)
    const get = async (path: string) => {
      const response = await fetch(`${API}${path}`, {
        headers: { Authorization: `Bearer ${bearer}` },
        cache: 'no-store',
        signal,
      })
      if (response.ok) return response.json()
      await response.body?.cancel()
      // produto do catálogo sem ninguém vendendo agora
      if (response.status === 404) return { results: [] }
      if (response.status === 401) token = null
      throw new Error(`Mercado Livre respondeu ${response.status}`)
    }
    const params = new URLSearchParams({
      status: 'active',
      site_id: 'MLB',
      q: text,
      limit: String(MAX_PRODUCTS),
    })
    const { results: products } = productsSchema.parse(
      await get(`/products/search?${params}`),
    )
    const found = await Promise.allSettled(
      products.slice(0, MAX_PRODUCTS).map(async (product) => {
        const { results } = listingsSchema.parse(
          await get(`/products/${encodeURIComponent(product.id)}/items`),
        )
        const [best] = results
          .flatMap(({ price, ...listing }) =>
            price &&
            price > 0 &&
            listing.currency_id === 'BRL' &&
            (listing.condition ?? 'new') === 'new'
              ? [{ price, free: listing.shipping?.free_shipping === true }]
              : [],
          )
          .sort((a, b) => a.price - b.price)
        return best && { product, best }
      }),
    )
    // um produto que falhou não derruba os outros; todos, sim
    const failure = found.find((result) => result.status === 'rejected')
    const offers = found.flatMap((result) =>
      result.status === 'fulfilled' && result.value ? [result.value] : [],
    )
    if (failure?.status === 'rejected' && !offers.length) throw failure.reason
    return offers.map(({ product, best }) => {
      const picture = product.pictures[0]?.url?.replace(/^http:/i, 'https:')
      return {
        source: 'mercado-livre' as const,
        title: product.name,
        merchant: 'Mercado Livre',
        url: `https://www.mercadolivre.com.br/p/${encodeURIComponent(product.id)}`,
        imageUrl: picture && /^https:\/\//i.test(picture) ? picture : null,
        price: best.price,
        // sem frete grátis, o valor depende do CEP
        shippingCost: best.free ? 0 : null,
        available: true,
        estimatedDeliveryAt: null,
      }
    })
  },
})
