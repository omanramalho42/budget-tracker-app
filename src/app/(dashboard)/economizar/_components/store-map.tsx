'use client'

import { useTranslations } from 'next-intl'
import 'maplibre-gl/dist/maplibre-gl.css'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Layer,
  Map,
  Marker,
  NavigationControl,
  type MapRef,
} from '@vis.gl/react-maplibre'
import { motion, useReducedMotion } from 'framer-motion'
import { Box, Store } from 'lucide-react'

import { cn } from '@/lib/utils'
import type { Point } from '@/services/microservice/prices'
import type { StoreRoute } from '@/services/microservice/stores'

import { money, priceOf } from './format'
import RouteTrip from './route-trip'
import type { StoreValue } from './store-values'
import Walker from './walker'

// OpenFreeMap: sem chave nem cadastro. A atribuição aparece no próprio mapa
const looks = {
  liberty: 'colorful',
  positron: 'light',
  fiord: 'night',
} as const
type Look = keyof typeof looks
const lookNames = Object.keys(looks) as Look[]
const LOOK_KEY = 'economizar:mapa'
const PITCH = 50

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
  const t = useTranslations('StoreMap')
  // textos dos controles do próprio MapLibre
  const locale = useMemo(
    () => ({
      'NavigationControl.ZoomIn': t('zoomIn'),
      'NavigationControl.ZoomOut': t('zoomOut'),
      'AttributionControl.ToggleAttribution': t('credits'),
      'Map.Title': t('title'),
      'CooperativeGesturesHandler.WindowsHelpText': t('windowsHelp'),
      'CooperativeGesturesHandler.MacHelpText': t('macHelp'),
      'CooperativeGesturesHandler.MobileHelpText': t('mobileHelp'),
    }),
    [t],
  )
  const still = useReducedMotion()
  // o mapa só existe no navegador
  const [look, setLook] = useState<Look>(
    () =>
      lookNames.find((name) => name === localStorage.getItem(LOOK_KEY)) ??
      'liberty',
  )
  const [tilted, setTilted] = useState(true)
  const map = useRef<MapRef>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading')

  // enquanto o boneco vai até a loja, só um ponto marca onde a pessoa está
  const [arrived, setArrived] = useState<StoreRoute | null>(null)
  const finishTrip = useCallback(() => setArrived(route), [route])
  const travelling = Boolean(route && arrived !== route)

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
      padding: { top: 88, bottom: 56, left: 72, right: 104 },
      maxZoom: 15,
      pitch: tilted ? PITCH : 0,
      duration: still ? 0 : 1_000,
    })
  }, [view, state, tilted, still])

  return (
    <div className="relative h-80 overflow-hidden rounded-lg border sm:h-[26rem]">
      <Map
        ref={map}
        mapStyle={`https://tiles.openfreemap.org/styles/${look}`}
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
        {/* o Colorido já vem com prédios */}
        {look !== 'liberty' && tilted && (
          <Layer
            id="tall-buildings"
            type="fill-extrusion"
            source="openmaptiles"
            source-layer="building"
            minzoom={14}
            paint={{
              'fill-extrusion-color': look === 'fiord' ? '#5b6b8c' : '#d9dde3',
              'fill-extrusion-height': [
                'coalesce',
                ['get', 'render_height'],
                5,
              ],
              'fill-extrusion-base': [
                'coalesce',
                ['get', 'render_min_height'],
                0,
              ],
              'fill-extrusion-opacity': 0.8,
            }}
          />
        )}
        {route && (
          <RouteTrip key={selected} route={route} onDone={finishTrip} />
        )}
        {stores.map((store, index) => {
          const cents = store.basketCents ?? store.match?.priceCents ?? null
          const price =
            store.basketCents === null && store.match
              ? priceOf(store.match.priceCents, store.match)
              : cents !== null && money(cents)
          // sem isto, a loja com menos itens pareceria a mais barata
          const listed = store.foundItems + store.missingItems.length
          const partial =
            store.foundItems > 0 && store.missingItems.length > 0
              ? t('foundOf', { foundItems: store.foundItems, listed })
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
              <motion.button
                type="button"
                initial={still ? false : { opacity: 0, y: -28 }}
                animate={{ opacity: 1, y: 0, scale: active ? 1.15 : 1 }}
                whileHover={{ scale: 1.15 }}
                transition={{
                  type: 'spring',
                  stiffness: 380,
                  damping: 16,
                  delay: active ? 0 : Math.min(index, 10) * 0.05,
                }}
                style={{ originY: 1 }}
                aria-pressed={active}
                aria-label={[
                  store.name,
                  price,
                  partial && t('partialItems', { partial }),
                ]
                  .filter(Boolean)
                  .join(', ')}
                title={store.name}
                onClick={() => onSelect(store.cnpj)}
                className="flex flex-col items-center drop-shadow-md"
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
                  {price}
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
              </motion.button>
            </Marker>
          )
        })}
        {origin && (
          <Marker
            longitude={origin.lng}
            latitude={origin.lat}
            anchor="bottom"
            offset={[0, 8]}
            style={{ zIndex: 4, pointerEvents: 'none' }}
          >
            <div
              role="img"
              aria-label={t('youAreHere')}
              className="relative flex h-14 w-10 items-end justify-center"
            >
              {/* sombra no chão, que pulsa onde a pessoa está */}
              {!still && (
                <motion.span
                  className="absolute bottom-0 h-4 w-8 rounded-[50%] bg-blue-500"
                  animate={{ scale: [1, 2.2], opacity: [0.6, 0] }}
                  transition={{
                    duration: 1.8,
                    repeat: Infinity,
                    ease: 'easeOut',
                  }}
                />
              )}
              <span className="absolute bottom-0.5 h-3 w-6 rounded-[50%] border-2 border-white bg-blue-500" />
              {!travelling && (
                <span className="relative mb-1.5">
                  <Walker />
                </span>
              )}
            </div>
          </Marker>
        )}
      </Map>
      {state === 'ready' && (
        <div className="absolute left-2 top-2 flex flex-wrap gap-1 pr-14">
          <div
            role="group"
            aria-label={t('mapStyle')}
            className="flex rounded-md border bg-background/90 p-0.5 shadow"
          >
            {lookNames.map((name) => (
              <button
                key={name}
                type="button"
                aria-pressed={look === name}
                onClick={() => {
                  setLook(name)
                  localStorage.setItem(LOOK_KEY, name)
                }}
                className={cn(
                  'rounded px-2 py-1 text-xs',
                  look === name && 'bg-primary text-primary-foreground',
                )}
              >
                {t(looks[name])}
              </button>
            ))}
          </div>
          <button
            type="button"
            aria-pressed={tilted}
            onClick={() => setTilted((value) => !value)}
            className={cn(
              'flex items-center gap-1 rounded-md border px-2 py-1 text-xs shadow',
              tilted
                ? 'bg-primary text-primary-foreground'
                : 'bg-background/90',
            )}
          >
            <Box className="h-3.5 w-3.5" />
            3D
          </button>
        </div>
      )}
      {state !== 'ready' && (
        <p
          role="status"
          className="absolute inset-0 flex items-center justify-center bg-muted p-6 text-center text-sm text-muted-foreground"
        >
          {state === 'loading'
            ? t('openingTheMap')
            : t('theMapDidntOpenInThis')}
        </p>
      )}
    </div>
  )
}
