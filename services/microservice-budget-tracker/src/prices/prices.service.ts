import { Injectable } from '@nestjs/common'
import { isoDay } from '../common/schemas.js'
import type { Company } from '../generated/prisma/client.js'
import { PrismaService } from '../prisma/prisma.service.js'
import { roadKm, type Point } from '../stores/geo.js'
import { planBasket, type Offer } from './plan.js'
import type { BasketInput, SearchInput } from './prices.schemas.js'
import {
  isFuel,
  matches,
  parseProduct,
  sameSize,
  searchFragment,
  sizeLabel,
  type Product,
} from './products.js'

const DAY_MS = 24 * 60 * 60 * 1000
// distância mínima entre duas compras para falar em variação de preço
const HISTORY_GAP_MS = 20 * DAY_MS
const FUEL_DAYS = 45
const TANK_LITERS = 40
const MAX_ROWS = 4000

type StoreInfo = Pick<
  Company,
  'name' | 'district' | 'city' | 'state' | 'lat' | 'lng'
>
type Row = Product &
  Offer & { cnpj: string; storeName: string; store: StoreInfo | undefined }

function groupBy<T>(rows: T[], keyOf: (row: T) => string) {
  const groups = new Map<string, T[]>()
  for (const row of rows) {
    const group = groups.get(keyOf(row))
    if (group) group.push(row)
    else groups.set(keyOf(row), [row])
  }
  return groups
}

const median = (values: number[]) =>
  [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)]

const productId = (row: Product) => `${row.key}|${row.size}|${row.sizeUnit}`

/** Tira erros de leitura grosseiros, comparando produtos do mesmo tamanho. */
function withoutOutliers(rows: Row[]) {
  return Array.from(groupBy(rows, productId).values()).flatMap((group) => {
    if (group.length < 4) return group
    const middle = median(group.map((row) => row.priceCents))
    return group.filter(
      (row) => row.priceCents >= middle / 4 && row.priceCents <= middle * 4,
    )
  })
}

/** Só o tamanho mais comum: o preço de 1 kg não se compara com o de 5 kg. */
function commonSize(rows: Row[]) {
  const groups = Array.from(
    groupBy(rows, (row) => `${row.size}|${row.sizeUnit}`).values(),
  )
  return groups.sort((a, b) => b.length - a.length)[0] ?? []
}

const locationOf = ({ store }: Row): Point | null =>
  store && store.lat !== null && store.lng !== null
    ? { lat: store.lat, lng: store.lng }
    : null

function distanceTo(row: Row, origin: Point | null) {
  const location = locationOf(row)
  return origin && location ? roadKm(origin, location) : null
}

// loja sem posição conhecida continua na lista, sem distância
const within = (km: number | null, radiusKm: number) =>
  km === null || km <= radiusKm

const roundKm = (km: number | null) =>
  km === null ? null : Math.round(km * 10) / 10

const describeStore = (row: Row, origin: Point | null) => ({
  name: row.storeName,
  district: row.store?.district ?? null,
  city: row.store?.city ?? null,
  state: row.store?.state ?? null,
  distanceKm: roundKm(distanceTo(row, origin)),
})

const describeOffer = ({ product, priceCents, observedOn, mine }: Row) => ({
  product,
  priceCents,
  observedOn,
  mine,
})

@Injectable()
export class PricesService {
  constructor(private readonly prisma: PrismaService) {}

  /** Preços que podem servir, do mais recente para o mais antigo. */
  private async candidates(userId: string, fragment: string, days: number) {
    const rows = await this.prisma.observation.findMany({
      where: {
        key: { contains: ` ${fragment}` },
        observedOn: {
          gt: new Date(Date.now() - days * DAY_MS),
          // o fuso do Budget pode estar um dia à frente do servidor
          lte: new Date(Date.now() + DAY_MS),
        },
      },
      orderBy: [{ observedOn: 'desc' }, { priceCents: 'asc' }],
      take: MAX_ROWS,
    })
    const companies = await this.prisma.company.findMany({
      where: { cnpj: { in: Array.from(new Set(rows.map((r) => r.cnpj))) } },
    })
    const stores = new Map(companies.map((company) => [company.cnpj, company]))
    return rows.map((row): Row => {
      const store = stores.get(row.cnpj)
      return {
        cnpj: row.cnpj,
        storeName: store?.name ?? row.storeName,
        store,
        product: row.product,
        key: row.key,
        size: row.size,
        sizeUnit: row.sizeUnit as Product['sizeUnit'],
        priceCents: row.priceCents,
        observedOn: isoDay(row.observedOn),
        // quem comprou nunca sai daqui: só se foi a própria pessoa
        mine: row.userId === userId,
      }
    })
  }

  private async find(userId: string, name: string, days: number) {
    const query = parseProduct(name)
    const fragment = searchFragment(query)
    if (!fragment) return []
    const rows = await this.candidates(userId, fragment, days)
    return withoutOutliers(rows.filter((row) => matches(query, row)))
  }

  async search(userId: string, input: SearchInput) {
    const rows = await this.find(userId, input.query, input.days)
    const nearby = rows.filter((row) =>
      within(distanceTo(row, input.origin), input.radiusKm),
    )
    const results = Array.from(
      groupBy(nearby, (row) => `${row.cnpj}|${productId(row)}`).values(),
      ([latest, ...older]) => {
        const previous = older.find(
          (row) =>
            Date.parse(latest.observedOn) - Date.parse(row.observedOn) >=
            HISTORY_GAP_MS,
        )
        return {
          cnpj: latest.cnpj,
          store: describeStore(latest, input.origin),
          size: sizeLabel(latest),
          ...describeOffer(latest),
          previous: previous ? describeOffer(previous) : null,
        }
      },
    ).sort(
      (a, b) =>
        a.priceCents - b.priceCents ||
        (a.store.distanceKm ?? Infinity) - (b.store.distanceKm ?? Infinity),
    )

    // referências comparam um tamanho só
    const reference = commonSize(nearby)
    const inCities = commonSize(rows).filter((row) => row.store?.city)
    return {
      results: results.slice(0, 50),
      referenceSize: reference[0] ? sizeLabel(reference[0]) : null,
      history: Array.from(
        groupBy(reference, (row) => row.observedOn.slice(0, 7)),
        ([month, group]) => ({
          month,
          minCents: Math.min(...group.map((row) => row.priceCents)),
          medianCents: median(group.map((row) => row.priceCents)),
        }),
      ).sort((a, b) => a.month.localeCompare(b.month)),
      // mesmo fora do raio
      cities: Array.from(
        groupBy(inCities, (row) => `${row.store!.city} - ${row.store!.state}`),
        ([city, group]) => ({
          city,
          medianCents: median(group.map((row) => row.priceCents)),
        }),
      ).sort((a, b) => a.medianCents - b.medianCents),
    }
  }

  async plan(userId: string, input: BasketInput) {
    const { origin, radiusKm } = input
    const [fuel, ...found] = await Promise.all([
      this.findFuel(userId, input),
      ...input.items.map(async ({ name }) => {
        const rows = await this.find(userId, name, input.days)
        return commonSize(
          rows.filter((row) => within(distanceTo(row, origin), radiusKm)),
        )
      }),
    ])

    const stores = new Map<
      string,
      { row: Row; offers: (Offer | null)[]; mine: number }
    >()
    found.forEach((rows, index) => {
      for (const [cnpj, storeRows] of groupBy(rows, (row) => row.cnpj)) {
        const store = stores.get(cnpj) ?? {
          row: storeRows[0],
          offers: input.items.map(() => null),
          mine: 0,
        }
        // o preço atual de cada produto é o mais recente; entre marcas, o menor
        const current = Array.from(
          groupBy(storeRows, productId).values(),
          ([latest]) => latest,
        ).sort((a, b) => a.priceCents - b.priceCents)
        store.offers[index] = describeOffer(current[0])
        store.mine += storeRows.filter((row) => row.mine).length
        stores.set(cnpj, store)
      }
    })

    const literCents = input.fuelPriceCents ?? fuel?.medianCents ?? null
    const trip = {
      origin,
      centsPerKm: literCents === null ? null : literCents / input.kmPerLiter,
    }
    const quantities = input.items.map((item) => item.quantity)
    const options = Array.from(stores, ([cnpj, { row, offers }]) => ({
      cnpj,
      location: locationOf(row),
      offers,
    }))
    const { single, split } = planBasket(options, quantities, trip)

    // onde a pessoa costuma comprar esses itens, para medir a economia
    const [usualCnpj] =
      Array.from(stores)
        .filter(([, store]) => store.mine > 0)
        .sort(([, a], [, b]) => b.mine - a.mine)[0] ?? []
    const usual =
      planBasket(
        options.filter((store) => store.cnpj === usualCnpj),
        quantities,
        trip,
      ).single[0] ?? null

    const used = [...single, split, usual].flatMap(
      (plan) => plan?.stops.map((stop) => stop.cnpj) ?? [],
    )
    return {
      items: input.items.map((item, index) => ({
        ...item,
        comparedSize: found[index][0] ? sizeLabel(found[index][0]) : null,
      })),
      single,
      split,
      usual,
      fuel,
      stores: Object.fromEntries(
        used.map((cnpj) => [
          cnpj,
          describeStore(stores.get(cnpj)!.row, origin),
        ]),
      ),
    }
  }

  private async findFuel(
    userId: string,
    { fuel, kmPerLiter, origin, radiusKm }: BasketInput,
  ) {
    const rows = (
      await this.candidates(userId, fuel.slice(0, 3), FUEL_DAYS)
    ).filter((row) => isFuel(fuel, row.key, row.priceCents))
    const stations = Array.from(
      groupBy(rows, (row) => row.cnpj).values(),
      ([latest]) => ({
        cnpj: latest.cnpj,
        store: describeStore(latest, origin),
        ...describeOffer(latest),
      }),
    ).filter(({ store }) => within(store.distanceKm, radiusKm))
    if (!stations.length) return null
    // encher o tanque longe pode custar mais do que a diferença por litro
    const cost = ({ priceCents, store }: (typeof stations)[number]) =>
      priceCents * (TANK_LITERS + ((store.distanceKm ?? 0) * 2) / kmPerLiter)
    // um posto sem posição só é indicado se não houver outro
    const located = stations.filter(({ store }) => store.distanceKm !== null)
    const [station] = (located.length ? located : stations).sort(
      (a, b) => cost(a) - cost(b),
    )
    return {
      station,
      medianCents: median(stations.map(({ priceCents }) => priceCents)),
    }
  }
}
