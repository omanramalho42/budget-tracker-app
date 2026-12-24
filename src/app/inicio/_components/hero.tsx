'use client'

import { useEffect, useRef } from 'react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'

import { trialCredits, trialDays } from '@/lib/plan-catalog'

import { EYES, type HeroPose, type HeroScene, startHero } from './hero-scene'
import styles from './hero.module.css'
import { MoneyButton } from './money-button'

const ART = '/monny/topo'
/** Objetos atrás do Monny. `depth` é quanto cada um anda na rolagem. */
const OBJECTS = [
  { src: 'coin3', depth: 0.5, width: '15%', left: '-5%', top: '6%' },
  { src: 'cards', depth: 0.9, width: '31%', left: '80%', top: '2%' },
  { src: 'coin1', depth: 0.95, width: '21%', left: '-7%', top: '74%' },
  { src: 'receipt', depth: 1.2, width: '23%', left: '88%', top: '62%' },
]
const percent = (value: number) => `${value * 100}%`

/* eslint-disable @next/next/no-img-element */
/** O Monny com os olhos separados da foto, para poderem se mexer. */
function Pose({ name }: { name: HeroPose }) {
  const { ratio, eyes } = EYES[name]
  return (
    <div data-pose={name} className={styles.pose}>
      <img src={`${ART}/${name}.webp`} alt="" fetchPriority="high" />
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
          {OBJECTS.map(({ src, depth, ...style }) => (
            <img
              key={src}
              data-depth={depth}
              src={`${ART}/${src}.webp`}
              alt=""
              style={style}
            />
          ))}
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
        <div
          data-part="monny"
          id={styles.monny}
          role="img"
          aria-label={t('heroPicture')}
        >
          <Pose name="empe" />
          <Pose name="deitado" />
        </div>
      </div>
    </section>
  )
}
