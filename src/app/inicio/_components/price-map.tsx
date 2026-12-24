'use client'

import { useEffect, useRef, useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'

import { cn } from '@/lib/utils'

import { play, SPRING, useBrl, useOnceVisible } from './flow-motion'
import styles from './money-flow.module.css'

const ART = '/monny/equilibrio'
const ITEMS = ['rice', 'milkCarton', 'coffee', 'eggs'] as const
/** Lojas, preços e distâncias simulados, iguais para todo mundo. */
const STORES = [
  {
    name: 'Mercado Sol',
    left: 26.02,
    top: 30.82,
    label: '-42%',
    km: 1.3,
    prices: [25.9, 4.59, 17.5, 11.9],
    route: '520,692 428,646 530,555 345,468',
  },
  {
    name: 'Empório Vila',
    left: 54.64,
    top: 26.9,
    label: '-50%',
    km: 1.5,
    prices: [29.9, 6.2, 21.9, 13.5],
    route: '520,692 561,712 841,444 777,417',
  },
  {
    name: 'Super Esquina',
    left: 48.15,
    top: 66.56,
    label: '-34%',
    km: 1.1,
    prices: [28.9, 5.79, 18.9, 12.9],
    route: '520,692 561,712 453,815 670,929',
  },
  {
    name: 'Atacado Norte',
    left: 76.65,
    top: 47.54,
    label: '-58%',
    km: 1.9,
    prices: [22.9, 4.89, 15.9, 10.9],
    route: '520,692 561,712 754,527 1103,683',
  },
].map((store) => ({
  ...store,
  total: store.prices.reduce((sum, price) => sum + price, 0),
}))
const CHEAPEST = STORES.reduce((best, store) =>
  store.total < best.total ? store : best,
)
const HIGHEST = Math.max(...STORES.map(({ total }) => total))
const LOWEST = ITEMS.map((_, i) =>
  Math.min(...STORES.map(({ prices }) => prices[i])),
)

type Place = 'off' | 'asking' | 'found' | 'example'

/** Mapa de exemplo do Economizar, com o mercado mais em conta em verde. */
export function PriceMap() {
  const t = useTranslations('Landing')
  const locale = useLocale()
  const brl = useBrl()
  const map = useRef<HTMLDivElement>(null)
  const you = useRef<HTMLDivElement>(null)
  const route = useRef<SVGPolylineElement>(null)
  const [picked, setPicked] = useState(STORES.indexOf(CHEAPEST))
  const [place, setPlace] = useState<Place>('off')
  const near = place === 'found' || place === 'example'
  const store = STORES[picked]
  const best = store === CHEAPEST
  const km = (distance: number) =>
    `${distance.toLocaleString(locale, { minimumFractionDigits: 1 })} km`

  useOnceVisible(
    map,
    () =>
      map.current?.querySelectorAll('[data-pin]').forEach((pin, i) =>
        play(
          pin,
          [
            { transform: 'translateY(-70px)', opacity: 0 },
            { transform: 'none', opacity: 1 },
          ],
          { duration: 480, delay: i * 110, fill: 'backwards', easing: SPRING },
        ),
      ),
    0.3,
  )
  useEffect(() => {
    if (!near) return
    play(
      you.current,
      [
        { transform: 'translateY(-90px)', opacity: 0 },
        { transform: 'none', opacity: 1 },
      ],
      { duration: 520, easing: SPRING },
    )
  }, [near])
  useEffect(() => {
    if (!near || !route.current) return
    const length = route.current.getTotalLength()
    const strokeDasharray = `${length} ${length}`
    play(
      route.current,
      [
        { strokeDasharray, strokeDashoffset: length },
        { strokeDasharray, strokeDashoffset: 0 },
      ],
      { duration: 650, easing: 'cubic-bezier(.4,0,.2,1)' },
    )
  }, [near, picked])

  // a posição só libera a experiência: não é lida, guardada nem enviada
  function locate() {
    setPlace('asking')
    const finish = (next: Place) =>
      setPlace((now) => (now === 'asking' ? next : now))
    if (!navigator.geolocation) return finish('example')
    navigator.geolocation.getCurrentPosition(
      () => finish('found'),
      () => finish('example'),
      { timeout: 8000, maximumAge: 600_000 },
    )
    // alguns navegadores não respondem quando o pedido é ignorado
    setTimeout(() => finish('example'), 12_000)
  }

  return (
    <div className={styles.mapbox}>
      <div className={styles.intro}>
        <h3>{t('pricesTitle')}</h3>
        <p>{t('pricesText')}</p>
        {!near && (
          <button
            type="button"
            onClick={locate}
            disabled={place === 'asking'}
            className={styles.geo}
          >
            <svg
              viewBox="0 0 20 20"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              aria-hidden
            >
              <circle cx="10" cy="10" r="5" />
              <path d="M10 1v3M10 16v3M1 10h3M16 10h3" />
            </svg>
            <span>{t(place === 'asking' ? 'mapLocating' : 'mapLocate')}</span>
          </button>
        )}
        <p className={styles.geomsg} role="status">
          {place === 'found' && t('mapFound')}
          {place === 'example' && t('mapExample')}
        </p>
      </div>
      <div ref={map} className={styles.map}>
        {/* eslint-disable @next/next/no-img-element */}
        <img
          src={`${ART}/mapa.webp`}
          width={1500}
          height={1240}
          loading="lazy"
          alt=""
        />
        <svg viewBox="0 0 1500 1240" aria-hidden>
          <polyline ref={route} points={near ? store.route : ''} />
        </svg>
        {near && (
          <div ref={you} className={styles.you}>
            <img src={`${ART}/pino-laranja.webp`} alt="" />
            <span>{t('askYou')}</span>
          </div>
        )}
        {STORES.map((option, i) => (
          <button
            key={option.name}
            type="button"
            data-pin
            aria-pressed={i === picked}
            onPointerEnter={(event) => {
              if (event.pointerType === 'mouse') setPicked(i)
            }}
            onFocus={() => setPicked(i)}
            onClick={() => setPicked(i)}
            className={cn(styles.pin, option === CHEAPEST && styles.best)}
            style={
              {
                '--x': `${option.left}%`,
                '--y': `${option.top}%`,
                '--s': option.label,
              } as React.CSSProperties
            }
          >
            <span className={styles.lbl}>
              {option.name}
              <b className={styles.num}>{brl.format(option.total)}</b>
              {near && (
                <span className={cn(styles.num, styles.km)}>
                  {km(option.km)}
                </span>
              )}
            </span>
            <img
              src={`${ART}/pino-${option === CHEAPEST ? 'verde' : 'lilas'}.webp`}
              width={127}
              height={200}
              loading="lazy"
              alt=""
            />
          </button>
        ))}
        {/* eslint-enable @next/next/no-img-element */}
      </div>
      <div className={cn(styles.shop, best && styles.best)} aria-live="polite">
        <h4>
          <span>{store.name}</span>
          {near && <span className={styles.num}>{km(store.km)}</span>}
        </h4>
        <ul>
          {ITEMS.map((item, i) => (
            <li
              key={item}
              className={cn(store.prices[i] === LOWEST[i] && styles.low)}
            >
              <span>{t(item)}</span>
              <span className={styles.num}>{brl.format(store.prices[i])}</span>
            </li>
          ))}
        </ul>
        <p className={styles.sum2}>
          <span>{t('total')}</span>
          <span className={styles.num}>{brl.format(store.total)}</span>
        </p>
        <p className={styles.why}>
          {best
            ? t('mapBest', { amount: brl.format(HIGHEST - store.total) })
            : t('mapMore', {
                amount: brl.format(store.total - CHEAPEST.total),
                store: CHEAPEST.name,
              })}
        </p>
      </div>
    </div>
  )
}
