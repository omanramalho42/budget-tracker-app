import 'server-only'

import { combinedProvider } from './combined'
import { googleShoppingProvider } from './google-shopping'
import { mercadoLivreProvider } from './mercado-livre'
import { mockProvider } from './mock'
import { pricewiseProvider } from './pricewise'
import type { ProductSearchProvider } from './types'

/**
 * Quem busca os produtos: o Google Shopping, o Mercado Livre e o PriceWise,
 * todos os que estiverem configurados, ou os exemplos em desenvolvimento. Null
 * em produção sem nenhum deles: preço inventado não pode orientar uma
 * compra de verdade.
 */
export function productSearch(): ProductSearchProvider | null {
  const {
    SERPAPI_API_KEY,
    MERCADO_LIVRE_CLIENT_ID,
    MERCADO_LIVRE_CLIENT_SECRET,
    PRICEWISE_API_URL,
    PRICEWISE_API_KEY,
    NODE_ENV,
  } = process.env
  const google = SERPAPI_API_KEY
    ? googleShoppingProvider(SERPAPI_API_KEY)
    : null
  const mercadoLivre =
    MERCADO_LIVRE_CLIENT_ID && MERCADO_LIVRE_CLIENT_SECRET
      ? mercadoLivreProvider(
          MERCADO_LIVRE_CLIENT_ID,
          MERCADO_LIVRE_CLIENT_SECRET,
        )
      : null
  const pricewise =
    PRICEWISE_API_URL && PRICEWISE_API_KEY
      ? pricewiseProvider(PRICEWISE_API_URL, PRICEWISE_API_KEY)
      : null
  // da mais rápida para a mais lenta
  const [first, ...others] = [google, mercadoLivre, pricewise].filter(
    (provider) => provider !== null,
  )
  if (first)
    return others.reduce((fast, slow) => combinedProvider(fast, slow), first)
  return NODE_ENV === 'production' ? null : mockProvider()
}
