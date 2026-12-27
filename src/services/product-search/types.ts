/** Uma oferta encontrada, já na moeda pedida. */
export type ProductOffer = {
  title: string
  merchant: string
  url: string | null
  price: number
  /** null: a loja não informou. */
  shippingCost: number | null
  available: boolean
  /** Meia-noite UTC; null: a loja não informou. */
  estimatedDeliveryAt: Date | null
}

export type ProductQuery = {
  text: string
  /** Código ISO da moeda da pessoa. */
  currency: string
  signal?: AbortSignal
}

/** Quem encontra produtos e preços. Não compra nada. */
export interface ProductSearchProvider {
  /** Guardado em cada opção, em `PurchaseBundleItem.source`. */
  readonly name: 'google-shopping' | 'pricewise' | 'mock'
  search(query: ProductQuery): Promise<ProductOffer[]>
}
