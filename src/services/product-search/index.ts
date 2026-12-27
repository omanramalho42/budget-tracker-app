import 'server-only'

import { mockProvider } from './mock'
import { pricewiseProvider } from './pricewise'
import type { ProductSearchProvider } from './types'

/**
 * Quem busca os produtos: o PriceWise, se estiver configurado, ou os exemplos
 * em desenvolvimento. Null em produção sem o PriceWise: preço inventado não
 * pode orientar uma compra de verdade.
 */
export function productSearch(): ProductSearchProvider | null {
  const { PRICEWISE_API_URL, PRICEWISE_API_KEY, NODE_ENV } = process.env
  if (PRICEWISE_API_URL && PRICEWISE_API_KEY)
    return pricewiseProvider(PRICEWISE_API_URL, PRICEWISE_API_KEY)
  return NODE_ENV === 'production' ? null : mockProvider()
}
