/** Uma oferta encontrada, já na moeda pedida. */
export type ProductOffer = {
  /** De onde veio; guardado em `PurchaseBundleItem.source`. */
  source: 'google-shopping' | 'mercado-livre' | 'pricewise' | 'mock'
  title: string
  merchant: string
  url: string | null
  /** Foto do anúncio, sempre https; null: a fonte não informou. */
  imageUrl: string | null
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
  search(query: ProductQuery): Promise<ProductOffer[]>
}
