import 'server-only'

import { googleShoppingProvider } from './google-shopping'
import { mockProvider } from './mock'
import { pricewiseProvider } from './pricewise'
import type { ProductSearchProvider } from './types'

/**
 * Quem busca os produtos: o Google Shopping, se houver a chave da SerpApi, ou o
 * PriceWise, que as lojas costumam bloquear, ou os exemplos em desenvolvimento.
 * Null em produção sem nenhum dos dois: preço inventado não pode orientar uma
 * compra de verdade.
 */
export function productSearch(): ProductSearchProvider | null {
  const { SERPAPI_API_KEY, PRICEWISE_API_URL, PRICEWISE_API_KEY, NODE_ENV } =
    process.env
  if (SERPAPI_API_KEY) return googleShoppingProvider(SERPAPI_API_KEY)
  if (PRICEWISE_API_URL && PRICEWISE_API_KEY)
    return pricewiseProvider(PRICEWISE_API_URL, PRICEWISE_API_KEY)
  return NODE_ENV === 'production' ? null : mockProvider()
}
