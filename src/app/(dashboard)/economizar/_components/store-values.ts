import type { MapStores } from '@/services/microservice/stores'

import type { BasketItem } from './basket-card'

type MapStore = MapStores['stores'][number]

export type StoreValue = MapStore & {
  /** Soma dos itens da lista que a loja tem; null se não tem nenhum. */
  basketCents: number | null
  foundItems: number
  missingItems: string[]
}

export const validQuantity = (quantity: number) =>
  quantity > 0 && quantity <= 1000

/** Quanto a lista custa em cada loja, da melhor opção para a pior. */
export function valueStores(
  { items: names, stores }: Pick<MapStores, 'items' | 'stores'>,
  basket: BasketItem[],
): StoreValue[] {
  const quantities = new Map(basket.map((item) => [item.name, item.quantity]))
  return stores
    .map((store) => {
      let basketCents = 0
      let foundItems = 0
      // item novo na lista, com a consulta dele ainda a caminho
      const missingItems = basket
        .map((item) => item.name)
        .filter((name) => !names.includes(name))
      names.forEach((name, index) => {
        const quantity = quantities.get(name)
        // item já tirado da lista, com a consulta nova ainda a caminho
        if (quantity === undefined) return
        const offer = store.offers[index]
        if (!offer || !validQuantity(quantity)) {
          missingItems.push(name)
          return
        }
        foundItems++
        basketCents += Math.round(offer.priceCents * quantity)
      })
      return {
        ...store,
        basketCents: foundItems ? basketCents : null,
        foundItems,
        missingItems,
      }
    })
    .sort(
      (a, b) =>
        // um total com menos itens parece mais barato, mas não é
        b.foundItems - a.foundItems ||
        (a.basketCents ?? 0) - (b.basketCents ?? 0) ||
        (a.match?.priceCents ?? 0) - (b.match?.priceCents ?? 0) ||
        (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity),
    )
}
