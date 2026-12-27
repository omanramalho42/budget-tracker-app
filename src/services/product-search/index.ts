import 'server-only'

import { combinedProvider } from './combined'
import { googleShoppingProvider } from './google-shopping'
import { mockProvider } from './mock'
import { pricewiseProvider } from './pricewise'
import type { ProductSearchProvider } from './types'

/**
 * Quem busca os produtos: o Google Shopping e o PriceWise, juntos ou o que
 * estiver configurado, ou os exemplos em desenvolvimento. Null em produção sem
 * nenhum dos dois: preço inventado não pode orientar uma
 * compra de verdade.
 */
export function productSearch(): ProductSearchProvider | null {
  const { SERPAPI_API_KEY, PRICEWISE_API_URL, PRICEWISE_API_KEY, NODE_ENV } =
    process.env
  const google = SERPAPI_API_KEY
    ? googleShoppingProvider(SERPAPI_API_KEY)
    : null
  const pricewise =
    PRICEWISE_API_URL && PRICEWISE_API_KEY
      ? pricewiseProvider(PRICEWISE_API_URL, PRICEWISE_API_KEY)
      : null
  if (google && pricewise) return combinedProvider(google, pricewise)
  if (google || pricewise) return google ?? pricewise
  return NODE_ENV === 'production' ? null : mockProvider()
}
