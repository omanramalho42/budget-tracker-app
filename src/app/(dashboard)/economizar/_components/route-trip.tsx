import { useEffect, useMemo, useState } from 'react'
import { Layer, Marker, Source } from '@vis.gl/react-maplibre'
import { useReducedMotion } from 'framer-motion'

import type { StoreRoute } from '@/services/microservice/stores'

import { travelled } from './route-path'
import Walker from './walker'

const TRIP_MS = 4_500
const ARRIVED_MS = 900

const lineString = (coordinates: [number, number][]) => ({
  type: 'Feature' as const,
  properties: {},
  geometry: { type: 'LineString' as const, coordinates },
})
const rounded = { 'line-cap': 'round', 'line-join': 'round' } as const

/** O trajeto inteiro, com o boneco indo até a loja e pintando o caminho. */
export default function RouteTrip({
  route,
  onDone,
}: {
  route: StoreRoute
  /** O boneco chegou e volta para onde a pessoa está. */
  onDone: () => void
}) {
  const still = useReducedMotion()
  const [progress, setProgress] = useState(still ? 1 : 0)
  const [walking, setWalking] = useState(!still)

  useEffect(() => {
    if (still) {
      onDone()
      return
    }
    let frame = 0
    let timer: ReturnType<typeof setTimeout> | undefined
    let start: number | null = null
    const step = (now: number) => {
      start ??= now
      const part = Math.min((now - start) / TRIP_MS, 1)
      // sai e chega devagar
      setProgress(part * part * (3 - 2 * part))
      if (part < 1) {
        frame = requestAnimationFrame(step)
        return
      }
      timer = setTimeout(() => {
        setWalking(false)
        onDone()
      }, ARRIVED_MS)
    }
    frame = requestAnimationFrame(step)
    return () => {
      cancelAnimationFrame(frame)
      clearTimeout(timer)
    }
  }, [route, still, onDone])

  // só a parte percorrida muda a cada quadro
  const whole = useMemo(() => lineString(route.line), [route])
  const done = travelled(route.line, progress)
  const [lng, lat] = done[done.length - 1]
  return (
    <>
      <Source id="route" type="geojson" data={whole}>
        <Layer
          id="route-border"
          type="line"
          layout={rounded}
          paint={{ 'line-color': '#ffffff', 'line-width': 10 }}
        />
        <Layer
          id="route-ahead"
          type="line"
          layout={rounded}
          paint={{ 'line-color': '#93c5fd', 'line-width': 6 }}
        />
      </Source>
      <Source id="route-done" type="geojson" data={lineString(done)}>
        <Layer
          id="route-line"
          type="line"
          layout={rounded}
          paint={{ 'line-color': '#2563eb', 'line-width': 6 }}
        />
      </Source>
      {walking && (
        <Marker
          longitude={lng}
          latitude={lat}
          anchor="bottom"
          style={{ zIndex: 5, pointerEvents: 'none' }}
        >
          <Walker walking={progress < 1} />
        </Marker>
      )}
    </>
  )
}
