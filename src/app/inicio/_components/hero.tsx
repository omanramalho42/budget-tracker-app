'use client'

import { useEffect, useRef } from 'react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'

import { trialCredits, trialDays } from '@/lib/plan-catalog'

import { EYES, type HeroPose, type HeroScene, startHero } from './hero-scene'
import styles from './hero.module.css'
import { MoneyButton } from './money-button'

const ART = '/monny/topo'
/**
 * Objetos que voam em volta do Monny. `depth` é quanto cada um anda na rolagem
 * e `turn`, em que ponto da volta começa, de 0 a 1.
 */
const OBJECTS = [
  {
    src: 'coin3',
    label: 'heroCoin',
    depth: 0.5,
    width: 0.15,
    turn: 0.6,
    sound: 'coinIn',
  },
  {
    src: 'cards',
    label: 'heroCards',
    depth: 0.9,
    width: 0.29,
    turn: 0.87,
    sound: 'whoosh',
  },
  {
    src: 'receipt',
    label: 'heroReceipt',
    depth: 1.2,
    width: 0.22,
    turn: 0.13,
    sound: 'paper',
  },
  {
    src: 'coin1',
    label: 'heroCoin',
    depth: 0.95,
    width: 0.2,
    turn: 0.37,
    sound: 'coinIn',
  },
] as const
const percent = (value: number) => `${value * 100}%`

/* eslint-disable @next/next/no-img-element */
/** O Monny com os olhos separados da foto, para poderem se mexer. */
function Pose({ name }: { name: HeroPose }) {
  const { ratio, eyes, arm } = EYES[name]
  return (
    <div data-pose={name} className={styles.pose}>
      {arm && (
        <img
          data-arm
          src={`${ART}/${name}-braco.webp`}
          alt=""
          className={styles.braco}
          style={{
            left: percent(arm.x),
            top: percent(arm.y),
            width: percent(arm.w),
            transformOrigin: `${percent(arm.pivot[0])} ${percent(arm.pivot[1])}`,
          }}
        />
      )}
      <img
        src={`${ART}/${name}.webp`}
        alt=""
        fetchPriority="high"
        className={styles.corpo}
      />
      {eyes.map((eye, i) => (
        <div
          key={i}
          data-eye
          className={styles.olho}
          style={{
            left: percent(eye.x - eye.w / 2),
            top: percent(eye.y - (eye.h * ratio) / 2),
            width: percent(eye.w),
            height: percent(eye.h * ratio),
            transform: `rotate(${eye.turn}deg)`,
          }}
        >
          <div style={{ transform: `rotate(${-eye.turn}deg)` }}>
            <img
              data-iris
              className={styles.iris}
              src={`${ART}/iris-${name}${i}.webp`}
              alt=""
              style={{
                width: percent(eye.irisW / eye.w),
                height: percent(eye.irisH / eye.h),
                margin: `${percent(-eye.irisH / eye.w / 2)} ${percent(-eye.irisW / eye.w / 2)}`,
              }}
            />
            <i data-shine className={styles.brilho} />
            <i data-shine className={styles.brilho} />
            <div
              data-lid
              className={styles.palpebra}
              style={{ rotate: `${i ? 5 : -5}deg` }}
            />
          </div>
        </div>
      ))}
    </div>
  )
}

export function Hero({ signedIn }: { signedIn: boolean }) {
  const t = useTranslations('Landing')
  const track = useRef<HTMLElement>(null)
  const scene = useRef<HeroScene | null>(null)

  useEffect(() => {
    const control = new AbortController()
    const part = (name: string) =>
      track.current!.querySelector<HTMLElement>(`[data-part=${name}]`)!
    scene.current = startHero(
      {
        track: track.current!,
        stage: part('stage'),
        text: part('text'),
        orb: part('orb'),
        ball: part('ball'),
        ground: part('ground'),
        shadow: part('shadow'),
        monny: part('monny'),
        touch: part('touch'),
        slot: part('slot'),
        stars: part('stars'),
      },
      { on: styles.on, ready: styles.pronto },
      control.signal,
    )
    return () => control.abort()
  }, [])

  const main =
    'min-h-14 w-full px-7 text-lg font-bold sm:w-auto focus-visible:outline focus-visible:outline-4 focus-visible:outline-white'
  return (
    <section ref={track} id={styles.trilha} className="bg-[#1a0b47]">
      <div data-part="stage" id={styles.palco}>
        <div data-part="stars" id={styles.estrelas} aria-hidden />
        <div data-part="orb" className={styles.orbe} aria-hidden>
          <div data-part="ball" id={styles.bola} />
        </div>
        <div data-part="ground" id={styles.chao} aria-hidden />
        <div id={styles.colunas}>
          <div data-part="text" id={styles.texto} className="min-w-0">
            <h1 className="text-balance text-[clamp(2.2rem,10.6vw,3.4rem)] font-black leading-[1.02] tracking-tight min-[861px]:text-[clamp(2.5rem,5.4vw,4.5rem)]">
              {t('heroTitle')}
            </h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-violet-100/85 sm:text-xl lg:mt-5">
              {t('heroText')}
            </p>
            <div className="mt-5 flex flex-col gap-3 sm:flex-row lg:mt-8">
              {signedIn ? (
                <Link
                  href="/"
                  className={`${main} inline-flex items-center justify-center rounded-2xl bg-[#ff8a2b] text-[#1a0b47]`}
                >
                  {t('openApp')}
                </Link>
              ) : (
                <MoneyButton
                  href="/sign-up"
                  className={`${main} text-[#1a0b47]`}
                  skin="bg-[#ff8a2b]"
                  onBurst={() => scene.current?.hop()}
                >
                  {t('start')}
                </MoneyButton>
              )}
              <a
                href="#precos"
                className={`${main} inline-flex items-center justify-center rounded-2xl border-2 border-violet-300/40 transition-colors hover:bg-white/10 max-sm:min-h-12`}
              >
                {t('seePrices')}
              </a>
            </div>
            <p className="mt-3 text-sm text-violet-200/80 lg:mt-4">
              {t('trialLine', { days: trialDays, credits: trialCredits })}
            </p>
          </div>
          <div data-part="slot" id={styles.vaga} />
        </div>
        <div data-part="shadow" id={styles.sombra} aria-hidden />
        <div data-part="monny" id={styles.monny}>
          <div role="img" aria-label={t('heroPicture')}>
            <Pose name="acena" />
            <Pose name="deitado" />
          </div>
          <button
            type="button"
            data-part="touch"
            className={styles.toque}
            aria-label={t('heroPoke')}
          />
        </div>
        {/* na frente do Monny ou atrás dele, conforme o ponto da volta */}
        {OBJECTS.map(({ src, label, depth, width, turn, sound }) => (
          <button
            key={src}
            type="button"
            aria-label={t(label)}
            data-toy={sound}
            data-depth={depth}
            data-width={width}
            data-turn={turn}
            className={styles.objeto}
          >
            <img src={`${ART}/${src}.webp`} alt="" draggable={false} />
          </button>
        ))}
      </div>
    </section>
  )
}
