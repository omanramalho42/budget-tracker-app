'use client'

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
import { day, distance, duration, money, place } from './format'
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
            travelPending && <span>Calculando o tempo…</span>
          )}
          {km !== null && <span>{distance(km)}</span>}
        </span>
        <span className="block text-xs text-muted-foreground">
          {place(store.district, store.city)}
        </span>
        {store.match && (
          <span className="block text-xs text-muted-foreground">
            {store.match.product}: {money(store.match.priceCents)}, visto em{' '}
            {day(store.match.observedOn)}
          </span>
        )}
      </span>
      {itemCount > 0 && (
        <span className="shrink-0 text-right">
          {store.basketCents === null ? (
            <span className="text-xs text-muted-foreground">
              Sem preços da sua lista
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
                  ? `${store.foundItems} de ${itemCount} itens`
                  : 'Lista completa'}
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
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Lojas no mapa</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4 text-sm">
        {filter.query && (
          <div className="flex flex-wrap items-center gap-2">
            <p>
              Só lojas com <strong>{filter.query}</strong>
            </p>
            <Button variant="outline" size="sm" onClick={onClearFilter}>
              <X className="mr-1 h-4 w-4" />
              Ver todas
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
                Use sua localização, acima, para ver o trajeto e o tempo.
              </p>
            ) : route.data ? (
              <p>
                <strong>{duration(route.data.minutes)}</strong> de carro,{' '}
                {distance(route.data.km)} de trajeto
              </p>
            ) : (
              <p className="text-muted-foreground">
                {route.isError
                  ? 'Não foi possível traçar o caminho até essa loja agora.'
                  : 'Traçando o caminho…'}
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
                          {item.quantity.toLocaleString('pt-BR')} ×{' '}
                          {offer
                            ? `${offer.product} (${day(offer.observedOn)})`
                            : name}
                        </span>
                        <span>
                          {!offer
                            ? 'Sem preço'
                            : validQuantity(item.quantity)
                              ? money(
                                  Math.round(offer.priceCents * item.quantity),
                                )
                              : 'Confira a quantidade'}
                        </span>
                      </li>
                    )
                  )
                })}
              </ul>
            )}
          </motion.div>
        )}
        {map.isLoading && <p>Procurando lojas…</p>}
        {map.isError && (
          <div className="flex flex-wrap items-center gap-3">
            <p role="alert">Não foi possível buscar as lojas agora.</p>
            <Button variant="outline" size="sm" onClick={() => map.refetch()}>
              Tentar de novo
            </Button>
          </div>
        )}
        {map.data && !stores.length && (
          <p className="text-muted-foreground">
            {filter.query
              ? `Nenhuma loja com “${filter.query}” para mostrar no mapa`
              : 'Ainda não há lojas com preços compartilhados para mostrar no mapa'}
            {origin ? ` em até ${radiusKm} km` : ''}.
          </p>
        )}
        {stores.length > 0 && !items.length && (
          <p className="text-muted-foreground">
            Monte sua lista de compras, abaixo, para ver quanto ela custa em
            cada loja.
          </p>
        )}
        {travel.isError && (
          <p className="text-muted-foreground">
            O tempo até as lojas está indisponível no momento.
          </p>
        )}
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
                {showAll ? 'Mostrar menos' : `Ver as ${stores.length} lojas`}
              </Button>
            )}
          </div>
        )}
        {map.data && map.data.unlocated > 0 && (
          <p className="text-xs text-muted-foreground">
            {map.data.unlocated === 1
              ? '1 loja ainda não tem posição conhecida e está fora do mapa.'
              : `${map.data.unlocated} lojas ainda não têm posição conhecida e estão fora do mapa.`}
          </p>
        )}
        {map.data && map.data.hidden > 0 && (
          <p className="text-xs text-muted-foreground">
            O mapa mostra as {stores.length} lojas mais próximas. Diminua a
            distância ou busque um produto para ver outras.
          </p>
        )}
      </CardContent>
    </Card>
  )
}
