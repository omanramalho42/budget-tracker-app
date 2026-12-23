'use client'

import 'maplibre-gl/dist/maplibre-gl.css'

import { useEffect, useRef, useState } from 'react'
import {
  Layer,
  Map,
  Marker,
  NavigationControl,
  Source,
  type MapRef,
} from '@vis.gl/react-maplibre'
import { motion } from 'framer-motion'
import { PersonStanding, Store } from 'lucide-react'
import { useTheme } from 'next-themes'

import { cn } from '@/lib/utils'
import type { Point } from '@/services/microservice/prices'
import type { StoreRoute } from '@/services/microservice/stores'

import { money } from './format'
import type { StoreValue } from './store-values'

// OpenFreeMap: sem chave nem cadastro. A atribuição aparece no próprio mapa
const styleUrl = (theme?: string) =>
  `https://tiles.openfreemap.org/styles/${theme === 'dark' ? 'dark' : 'liberty'}`
const locale = {
  'NavigationControl.ZoomIn': 'Aproximar',
  'NavigationControl.ZoomOut': 'Afastar',
  'AttributionControl.ToggleAttribution': 'Mostrar os créditos do mapa',
  'Map.Title': 'Mapa das lojas',
  'CooperativeGesturesHandler.WindowsHelpText':
    'Use Ctrl e a rolagem para aproximar o mapa',
  'CooperativeGesturesHandler.MacHelpText':
    'Use ⌘ e a rolagem para aproximar o mapa',
  'CooperativeGesturesHandler.MobileHelpText':
    'Use dois dedos para mover o mapa',
}

/** Menor retângulo com todos os pontos, em [longitude, latitude]. */
function boundsOf(points: [number, number][]) {
  const lngs = points.map(([lng]) => lng)
  const lats = points.map(([, lat]) => lat)
  return [
    [Math.min(...lngs), Math.min(...lats)],
    [Math.max(...lngs), Math.max(...lats)],
  ] as [[number, number], [number, number]]
}

export default function StoreMap({
  stores,
  origin,
  route,
  selected,
  best,
  onSelect,
}: {
  stores: StoreValue[]
  origin: Point | null
  route: StoreRoute | null
  selected: string | null
  /** Melhor valor para a lista ou para a busca. */
  best: string | null
  onSelect: (cnpj: string) => void
}) {
  const { resolvedTheme } = useTheme()
  const map = useRef<MapRef>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading')

  const target = stores.find((store) => store.cnpj === selected)
  const points: [number, number][] = route
    ? [...route.line]
    : (target ? [target] : stores).map(({ lng, lat }) => [lng, lat])
  if (origin) points.push([origin.lng, origin.lat])
  // o enquadramento só muda com os pontos, e não a cada desenho da tela
  const view = points.length ? JSON.stringify(boundsOf(points)) : null
  useEffect(() => {
    if (!view || state !== 'ready') return
    map.current?.fitBounds(JSON.parse(view), {
      padding: { top: 72, bottom: 48, left: 56, right: 56 },
      maxZoom: 15,
      duration: 700,
    })
  }, [view, state])

  return (
    <div className="relative h-80 overflow-hidden rounded-lg border sm:h-[26rem]">
      <Map
        ref={map}
        mapStyle={styleUrl(resolvedTheme)}
        initialViewState={
          view
            ? { bounds: JSON.parse(view), fitBoundsOptions: { padding: 56 } }
            : { longitude: -52, latitude: -14, zoom: 3 }
        }
        maxZoom={18}
        dragRotate={false}
        touchPitch={false}
        cooperativeGestures
        locale={locale}
        onLoad={() => setState('ready')}
        // depois de aberto, a falha de um pedaço do mapa não o derruba
        onError={() =>
          setState((current) => (current === 'loading' ? 'failed' : current))
        }
      >
        <NavigationControl position="top-right" showCompass={false} />
        {route && (
          <Source
            id="route"
            type="geojson"
            data={{
              type: 'Feature',
              properties: {},
              geometry: { type: 'LineString', coordinates: route.line },
            }}
          >
            <Layer
              id="route-border"
              type="line"
              layout={{ 'line-cap': 'round', 'line-join': 'round' }}
              paint={{ 'line-color': '#ffffff', 'line-width': 8 }}
            />
            <Layer
              id="route-line"
              type="line"
              layout={{ 'line-cap': 'round', 'line-join': 'round' }}
              paint={{ 'line-color': '#2563eb', 'line-width': 5 }}
            />
          </Source>
        )}
        {stores.map((store) => {
          const cents = store.basketCents ?? store.match?.priceCents ?? null
          // sem isto, a loja com menos itens pareceria a mais barata
          const listed = store.foundItems + store.missingItems.length
          const partial =
            store.foundItems > 0 && store.missingItems.length > 0
              ? `${store.foundItems} de ${listed}`
              : null
          const active = store.cnpj === selected
          return (
            <Marker
              key={store.cnpj}
              longitude={store.lng}
              latitude={store.lat}
              anchor="bottom"
              style={{ zIndex: active ? 3 : store.cnpj === best ? 2 : 1 }}
            >
              <button
                type="button"
                aria-pressed={active}
                aria-label={[
                  store.name,
                  cents !== null && money(cents),
                  partial && `${partial} itens`,
                ]
                  .filter(Boolean)
                  .join(', ')}
                title={store.name}
                onClick={() => onSelect(store.cnpj)}
                className="flex flex-col items-center drop-shadow-md transition-transform hover:scale-105 focus-visible:scale-105"
              >
                <span
                  className={cn(
                    'flex items-center gap-1 whitespace-nowrap rounded-full border-2 border-white px-2 py-1 text-xs font-semibold text-white',
                    active
                      ? 'bg-blue-600'
                      : store.cnpj === best
                        ? 'bg-emerald-600'
                        : 'bg-zinc-700',
                  )}
                >
                  <Store className="h-3.5 w-3.5" />
                  {cents !== null && money(cents)}
                  {partial && (
                    <span className="font-normal opacity-80">({partial})</span>
                  )}
                </span>
                <span
                  className={cn(
                    '-mt-px h-0 w-0 border-x-[6px] border-t-8 border-x-transparent',
                    active
                      ? 'border-t-blue-600'
                      : store.cnpj === best
                        ? 'border-t-emerald-600'
                        : 'border-t-zinc-700',
                  )}
                />
              </button>
            </Marker>
          )
        })}
        {origin && (
          <Marker
            longitude={origin.lng}
            latitude={origin.lat}
            style={{ zIndex: 4, pointerEvents: 'none' }}
          >
            <div
              role="img"
              aria-label="Você está aqui"
              className="relative flex h-10 w-10 items-center justify-center"
            >
              <motion.span
                className="absolute inset-0 rounded-full bg-amber-400"
                animate={{ scale: [1, 1.7], opacity: [0.5, 0] }}
                transition={{ duration: 2, repeat: Infinity, ease: 'easeOut' }}
              />
              <span className="relative flex h-9 w-9 items-center justify-center rounded-full border-2 border-white bg-amber-500 text-black shadow-md">
                <PersonStanding className="h-6 w-6" strokeWidth={2.5} />
              </span>
            </div>
          </Marker>
        )}
      </Map>
      {state !== 'ready' && (
        <p
          role="status"
          className="absolute inset-0 flex items-center justify-center bg-muted p-6 text-center text-sm text-muted-foreground"
        >
          {state === 'loading'
            ? 'Abrindo o mapa…'
            : 'O mapa não abriu neste navegador. As lojas continuam na lista abaixo.'}
        </p>
      )}
    </div>
  )
}
