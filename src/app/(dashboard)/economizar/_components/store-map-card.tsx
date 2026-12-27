'use client'

import { useTranslations } from 'next-intl'
import { useMemo, useState } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import { Car, X } from 'lucide-react'
import dynamic from 'next/dynamic'

import {
  ListMapStores,
  StoreRoute,
  StoreTravelTimes,
} from '../../_actions/store-map'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { cn } from '@/lib/utils'
import type { Point } from '@/services/microservice/prices'
import type { Travel } from '@/services/microservice/stores'

import type { BasketItem } from './basket-card'
import { duration, money, place, priceOf, useFormats } from './format'
import type { SearchFilter } from './search-card'
import { validQuantity, valueStores, type StoreValue } from './store-values'

// o MapLibre só funciona no navegador
const StoreMap = dynamic(() => import('./store-map'), {
  ssr: false,
  loading: () => (
    <div className="h-80 animate-pulse rounded-lg bg-muted sm:h-[26rem]" />
  ),
})

const FIRST_STORES = 5
const ROUTE_STALE_MS = 30 * 60 * 1000

function StoreRow({
  store,
  travel,
  travelPending,
  itemCount,
  best,
  active,
  onSelect,
}: {
  store: StoreValue
  travel: Travel | undefined
  travelPending: boolean
  itemCount: number
  best: boolean
  active: boolean
  onSelect: () => void
}) {
  const t = useTranslations('StoreMapCard')
  const { day, distance } = useFormats()
  const km = travel?.km ?? store.distanceKm
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onSelect}
      className={cn(
        'flex w-full items-start justify-between gap-3 rounded-lg border p-3 text-left transition-colors hover:bg-accent',
        active && 'border-blue-500 bg-accent',
      )}
    >
      <span className="min-w-0 space-y-0.5">
        <span className="block font-medium">{store.name}</span>
        <span className="flex flex-wrap items-center gap-x-2 text-muted-foreground">
          {travel ? (
            <span className="flex items-center gap-1 text-foreground">
              <Car className="h-4 w-4" />
              {duration(travel.minutes)}
            </span>
          ) : (
            travelPending && <span>{t('calculatingTheTime')}</span>
          )}
          {km !== null && <span>{distance(km)}</span>}
        </span>
        <span className="block text-xs text-muted-foreground">
          {place(store.district, store.city)}
        </span>
        {store.match && (
          <span className="block text-xs text-muted-foreground">
            {t('productSeenOn', {
              product: store.match.product,
              priceCents: priceOf(store.match.priceCents, store.match),
            })}{' '}
            {day(store.match.observedOn)}
          </span>
        )}
      </span>
      {itemCount > 0 && (
        <span className="shrink-0 text-right">
          {store.basketCents === null ? (
            <span className="text-xs text-muted-foreground">
              {t('noPricesFromYourList')}
            </span>
          ) : (
            <>
              <span
                className={cn(
                  'block text-base font-semibold',
                  best && 'text-emerald-600 dark:text-emerald-400',
                )}
              >
                {money(store.basketCents)}
              </span>
              <span className="block text-xs text-muted-foreground">
                {store.missingItems.length
                  ? t('foundOfItems', {
                      foundItems: store.foundItems,
                      itemCount,
                    })
                  : t('fullList')}
              </span>
            </>
          )}
        </span>
      )}
    </button>
  )
}

export default function StoreMapCard({
  origin,
  radiusKm,
  items,
  filter,
  onClearFilter,
}: {
  origin: Point | null
  radiusKm: number
  items: BasketItem[]
  filter: SearchFilter
  onClearFilter: () => void
}) {
  const t = useTranslations('StoreMapCard')
  const { day, distance, decimal } = useFormats()
  const [choice, setChoice] = useState<string | null>(null)
  const [showAll, setShowAll] = useState(false)

  // a quantidade fica fora da consulta: o total é somado aqui
  const names = items.map((item) => item.name)
  const map = useQuery({
    queryKey: ['shared-prices', 'map', filter, names, origin, radiusKm],
    queryFn: () =>
      ListMapStores({
        query: filter.query || null,
        kind: filter.kind,
        items: names,
        origin,
        radiusKm,
      }),
    placeholderData: keepPreviousData,
    retry: 1,
  })
  const stores = useMemo(
    () => (map.data ? valueStores(map.data, items) : []),
    [map.data, items],
  )
  // a loja escolhida pode sair do mapa com outra busca
  const selected = stores.find((store) => store.cnpj === choice) ?? null
  const cnpjs = stores.map((store) => store.cnpj).sort()

  const travel = useQuery({
    queryKey: ['shared-prices', 'travel', origin, cnpjs],
    queryFn: () => StoreTravelTimes({ origin: origin!, cnpjs }),
    enabled: Boolean(origin && cnpjs.length && !map.isPlaceholderData),
    // do mesmo lugar, o tempo já calculado continua valendo
    placeholderData: (previous, query) =>
      query?.queryKey[2] === origin ? previous : undefined,
    staleTime: ROUTE_STALE_MS,
    retry: 1,
  })
  const route = useQuery({
    queryKey: ['shared-prices', 'route', origin, selected?.cnpj],
    queryFn: () => StoreRoute({ origin: origin!, cnpj: selected!.cnpj }),
    enabled: Boolean(origin && selected),
    staleTime: ROUTE_STALE_MS,
    retry: 1,
  })

  // só há uma melhor opção se houver outra loja com preço para comparar
  const priced = stores.filter((store) => store.basketCents ?? store.match)
  const best = priced.length > 1 ? priced[0].cnpj : null
  const visible = showAll ? stores : stores.slice(0, FIRST_STORES)
  const rows =
    selected && !visible.includes(selected) ? [...visible, selected] : visible
  const select = (cnpj: string) =>
    setChoice((current) => (current === cnpj ? null : cnpj))

  return (
    <div className="grid min-w-0 gap-5">
      <Card className="min-w-0 rounded-2xl border-border/70 bg-card/90">
        <CardHeader>
          <CardTitle className="text-lg">{t('storesOnTheMap')}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4 text-sm">
          {filter.query && (
            <div className="flex flex-wrap items-center gap-2">
              <p>
                {t('onlyStoresWith')} <strong>{filter.query}</strong>
              </p>
              <Button variant="outline" size="sm" onClick={onClearFilter}>
                <X className="mr-1 h-4 w-4" />
                {t('seeAll')}
              </Button>
            </div>
          )}
          <StoreMap
            stores={stores}
            origin={origin}
            route={(origin && selected && route.data) || null}
            selected={selected?.cnpj ?? null}
            best={best}
            onSelect={select}
          />
          {selected && (
            <motion.div
              key={selected.cnpj}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-2 rounded-lg border border-blue-500 p-4"
              aria-live="polite"
            >
              <p className="text-base font-medium">{selected.name}</p>
              {!origin ? (
                <p className="text-muted-foreground">
                  {t('useYourLocationAboveToSee')}
                </p>
              ) : route.data ? (
                <p>
                  <strong>{duration(route.data.minutes)}</strong> {t('byCar')}{' '}
                  {t('routeLength', { km: distance(route.data.km) })}
                </p>
              ) : (
                <p className="text-muted-foreground">
                  {route.isError
                    ? t('couldntDrawTheRouteToThis')
                    : t('drawingTheRoute')}
                </p>
              )}
              {items.length > 0 && map.data && (
                <ul className="text-xs text-muted-foreground">
                  {map.data.items.map((name, index) => {
                    const item = items.find((other) => other.name === name)
                    const offer = selected.offers[index]
                    return (
                      item && (
                        <li key={name} className="flex justify-between gap-3">
                          <span>
                            {decimal(item.quantity)} ×{' '}
                            {offer
                              ? `${offer.product} (${day(offer.observedOn)})`
                              : name}
                          </span>
                          <span>
                            {!offer
                              ? t('noPrice')
                              : validQuantity(item.quantity)
                                ? money(
                                    Math.round(
                                      offer.priceCents * item.quantity,
                                    ),
                                  )
                                : t('checkTheQuantity')}
                          </span>
                        </li>
                      )
                    )
                  })}
                </ul>
              )}
            </motion.div>
          )}
          {map.isLoading && <p>{t('lookingForStores')}</p>}
          {map.isError && (
            <div className="flex flex-wrap items-center gap-3">
              <p role="alert">{t('couldntSearchForStoresRightNow')}</p>
              <Button variant="outline" size="sm" onClick={() => map.refetch()}>
                {t('tryAgain')}
              </Button>
            </div>
          )}
          {map.data && !stores.length && (
            <p className="text-muted-foreground">
              {filter.query
                ? t('noStoreWith', { query: filter.query })
                : t('thereAreNoStoresWithShared')}
              {origin ? t('withinKm', { radiusKm }) : ''}.
            </p>
          )}
          {stores.length > 0 && !items.length && (
            <p className="text-muted-foreground">
              {t('buildYourShoppingListBelowTo')}
            </p>
          )}
          {travel.isError && (
            <p className="text-muted-foreground">
              {t('travelTimeToStoresIsUnavailable')}
            </p>
          )}
        </CardContent>
      </Card>
      <Card className="min-w-0 rounded-2xl border-border/70 bg-card/90">
        <CardHeader>
          <CardTitle className="text-lg">{t('storeRanking')}</CardTitle>
          <p className="text-sm text-muted-foreground">
            {t('rankingDescription')}
          </p>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 text-sm">
          {rows.length > 0 && (
            <div
              className={cn(
                'flex flex-col gap-2 transition-opacity',
                map.isPlaceholderData && 'opacity-60',
              )}
            >
              {rows.map((store) => (
                <StoreRow
                  key={store.cnpj}
                  store={store}
                  travel={origin ? travel.data?.stores[store.cnpj] : undefined}
                  travelPending={travel.isLoading}
                  itemCount={items.length}
                  best={store.cnpj === best}
                  active={store.cnpj === selected?.cnpj}
                  onSelect={() => select(store.cnpj)}
                />
              ))}
              {stores.length > FIRST_STORES && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowAll((value) => !value)}
                >
                  {showAll
                    ? t('showLess')
                    : t('seeAllStores', { count: stores.length })}
                </Button>
              )}
            </div>
          )}
          {map.data && map.data.unlocated > 0 && (
            <p className="text-xs text-muted-foreground">
              {map.data.unlocated === 1
                ? t('n1StoreHasNoKnownPosition')
                : t('storesOffMap', { unlocated: map.data.unlocated })}
            </p>
          )}
          {map.data && map.data.hidden > 0 && (
            <p className="text-xs text-muted-foreground">
              {t('nearestStores', { count: stores.length })}
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
