// Escolha de onde comprar. Cálculo puro, sem banco.
import { roadKm, type Point } from '../stores/geo.js'

export type Offer = {
  product: string
  priceCents: number
  observedOn: string
  mine: boolean
}
export type PlanStore = {
  cnpj: string
  location: Point | null
  /** Uma posição por item da lista; null se a loja não tem preço. */
  offers: (Offer | null)[]
}
export type Plan = {
  stops: { cnpj: string; items: { index: number; offer: Offer }[] }[]
  missing: number[]
  productsCents: number
  /** Ida e volta passando pelas lojas. null sem a posição de todas. */
  km: number | null
  tripCents: number | null
  totalCents: number
}

export type Trip = {
  origin: Point | null
  /** Custo por km rodado, em centavos. null se faltar preço do combustível. */
  centsPerKm: number | null
}

function build(stores: PlanStore[], quantities: number[], trip: Trip): Plan {
  const stops = stores.map(({ cnpj }) => ({
    cnpj,
    items: [] as Plan['stops'][number]['items'],
  }))
  const missing: number[] = []
  let productsCents = 0
  quantities.forEach((quantity, index) => {
    let best = -1
    stores.forEach((store, position) => {
      const offer = store.offers[index]
      if (
        offer &&
        (best < 0 || offer.priceCents < stores[best].offers[index]!.priceCents)
      )
        best = position
    })
    if (best < 0) {
      missing.push(index)
      return
    }
    const offer = stores[best].offers[index]!
    stops[best].items.push({ index, offer })
    productsCents += Math.round(offer.priceCents * quantity)
  })
  // só visita quem vende algo mais barato
  const visited = stops.filter((stop) => stop.items.length)
  const points = visited.map(
    (stop) => stores.find((store) => store.cnpj === stop.cnpj)!.location,
  )
  let km: number | null = null
  if (trip.origin && points.every((point) => point !== null)) {
    const route = [trip.origin, ...(points as Point[]), trip.origin]
    km = route
      .slice(1)
      .reduce((total, point, index) => total + roadKm(route[index], point), 0)
  }
  const tripCents =
    km !== null && trip.centsPerKm !== null
      ? Math.round(km * trip.centsPerKm)
      : null
  return {
    stops: visited,
    missing,
    productsCents,
    km: km === null ? null : Math.round(km * 10) / 10,
    tripCents,
    totalCents: productsCents + (tripCents ?? 0),
  }
}

// mais itens encontrados primeiro; depois, o menor gasto com o trajeto
const better = (a: Plan, b: Plan) =>
  a.missing.length - b.missing.length ||
  // sem o custo do trajeto, o total pareceria menor do que é
  Number(a.tripCents === null) - Number(b.tripCents === null) ||
  a.totalCents - b.totalCents ||
  a.stops.length - b.stops.length

export function planBasket(
  stores: PlanStore[],
  quantities: number[],
  trip: Trip,
) {
  const useful = stores
    .filter((store) => store.offers.some(Boolean))
    .sort(
      (a, b) =>
        b.offers.filter(Boolean).length - a.offers.filter(Boolean).length,
    )
    // pares crescem ao quadrado: 40 lojas já dão 780 combinações
    .slice(0, 40)
  const single = useful
    .map((store) => build([store], quantities, trip))
    .sort(better)
  const pairs = useful
    .flatMap((a, index) =>
      useful.slice(index + 1).map((b) => build([a, b], quantities, trip)),
    )
    .filter((plan) => plan.stops.length === 2)
    .sort(better)
  // duas paradas só valem se acharem mais itens ou custarem menos no total,
  // já com o combustível. Sem saber o trajeto, a economia não é certa
  const split =
    pairs[0] && single[0] && better(pairs[0], single[0]) < 0 ? pairs[0] : null
  return { single: single.slice(0, 3), split }
}
