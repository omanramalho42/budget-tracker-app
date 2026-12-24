'use client'

import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { useAsRef } from '@/hooks/use-as-ref'
import { cn } from '@/lib/utils'

import { ChangelogDialog } from './changelog-dialog'
import { type Flight, type FlightPose, startFlight } from './flight'
import styles from './monny-changelog.module.css'
import { RELEASES } from './releases'
import {
  markShownInTab,
  type SeenRelease,
  seenInBrowser,
  shownInTab,
} from './seen-release'

const ART = '/monny/voo'
const POSES: FlightPose[] = ['voa', 'tonto', 'susto']
const PLAY = 'monny-changelog:play'
/** Espera antes de decolar, para não disputar com a abertura da página. */
const TAKE_OFF = 1500
/** Quanto ele segura a placa antes de ir embora, em ms. */
const PATIENCE = 14_000

const prefersStill = () =>
  matchMedia('(prefers-reduced-motion: reduce)').matches

/** Gatilho manual: faz o Monny voar mesmo que a pessoa já tenha visto. */
export const playMonnyChangelog = () => dispatchEvent(new Event(PLAY))

export function PlayChangelogButton({
  className,
  children,
}: {
  className?: string
  children: ReactNode
}) {
  return (
    <button type="button" onClick={playMonnyChangelog} className={className}>
      {children}
    </button>
  )
}

/**
 * O Monny atravessa a tela de nave, bate fora dela e volta com a placa NEW.
 * Voa sozinho quando há um lançamento que a pessoa não viu. Clicar nele, no voo
 * ou com a placa, marca como visto e abre as novidades.
 */
export function MonnyChangelogEasterEgg({
  latestReleaseId = RELEASES[0].id,
  seen = seenInBrowser,
  shakeSelector,
}: {
  latestReleaseId?: string
  /** Troque para guardar no banco, por conta, em vez do navegador. */
  seen?: SeenRelease
  /** Elementos que tremem com a explosão. */
  shakeSelector?: string
}) {
  const t = useTranslations('MonnyChangelog')
  const [stage, setStage] = useState<'idle' | 'flying' | 'sign' | 'leaving'>(
    'idle',
  )
  const [open, setOpen] = useState(false)
  const layer = useRef<HTMLDivElement>(null)
  const flight = useRef<Flight | null>(null)
  const opener = useRef<HTMLElement | null>(null)
  const store = useAsRef(seen)

  const markSeen = useCallback(async () => {
    try {
      await store.current.write(latestReleaseId)
    } catch {
      // sem onde guardar, ele volta na próxima visita
    }
  }, [store, latestReleaseId])

  const show = useCallback(() => {
    setStage('idle')
    setOpen(true)
    markSeen()
  }, [markSeen])

  // voa sozinho só com lançamento não visto
  useEffect(() => {
    let active = true
    let timer = 0
    const check = async () => {
      if (shownInTab(latestReleaseId)) return
      try {
        if ((await store.current.read()) === latestReleaseId) return
      } catch {
        // na dúvida, mostra
      }
      if (!active) return
      timer = window.setTimeout(() => {
        markShownInTab(latestReleaseId)
        setStage((now) =>
          now === 'idle' ? (prefersStill() ? 'sign' : 'flying') : now,
        )
      }, TAKE_OFF)
    }
    check()
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [store, latestReleaseId])

  useEffect(() => {
    const play = () => {
      opener.current = document.activeElement as HTMLElement | null
      markShownInTab(latestReleaseId)
      // quem pede menos movimento vai direto às novidades
      if (prefersStill()) return show()
      setStage((now) => (now === 'flying' ? now : 'flying'))
    }
    addEventListener(PLAY, play)
    return () => removeEventListener(PLAY, play)
  }, [latestReleaseId, show])

  useEffect(() => {
    if (stage !== 'flying') return
    const control = new AbortController()
    const part = <T extends HTMLElement>(name: string) =>
      layer.current!.querySelector<T>(`[data-part=${name}]`)!
    startFlight(
      {
        canvas: part<HTMLCanvasElement>('canvas'),
        ship: part('ship'),
        sign: part('sign'),
        poses: {
          voa: part<HTMLImageElement>('voa'),
          tonto: part<HTMLImageElement>('tonto'),
          susto: part<HTMLImageElement>('susto'),
        },
        shaken: () =>
          shakeSelector
            ? Array.from(document.querySelectorAll<HTMLElement>(shakeSelector))
            : [],
        art: ART,
      },
      control.signal,
      () => setStage('sign'),
    ).then(
      (started) => {
        if (!control.signal.aborted) flight.current = started
      },
      () => {
        // uma imagem não carregou: melhor não voar do que voar pela metade
        if (!control.signal.aborted) setStage('idle')
      },
    )
    const release = () => flight.current?.release()
    addEventListener('pointerup', release, { signal: control.signal })
    addEventListener('pointercancel', release, { signal: control.signal })
    return () => {
      control.abort()
      flight.current = null
    }
  }, [stage, shakeSelector])

  // com o cursor ou o foco nele, o Monny espera
  const [waiting, setWaiting] = useState(false)
  useEffect(() => {
    if (stage !== 'sign' || waiting) return
    const timer = setTimeout(() => setStage('leaving'), PATIENCE)
    return () => clearTimeout(timer)
  }, [stage, waiting])
  useEffect(() => {
    if (stage === 'idle') setWaiting(false)
    if (stage !== 'leaving') return
    const timer = setTimeout(() => setStage('idle'), 450)
    return () => clearTimeout(timer)
  }, [stage])

  return (
    <>
      {stage !== 'idle' &&
        createPortal(
          <div ref={layer} className={styles.layer}>
            <canvas data-part="canvas" className={styles.canvas} aria-hidden />
            {/* eslint-disable @next/next/no-img-element */}
            {stage === 'flying' && (
              <div data-part="ship" className={styles.ship}>
                {POSES.map((pose) => (
                  <img
                    key={pose}
                    data-part={pose}
                    src={`${ART}/${pose}.webp`}
                    alt=""
                    draggable={false}
                  />
                ))}
                <button
                  type="button"
                  aria-label={t('open')}
                  className={styles.hit}
                  // parado sob o dedo, o clique não se perde no meio do voo
                  onPointerDown={() => flight.current?.hold()}
                  onClick={show}
                />
              </div>
            )}
            <div
              data-part="sign"
              className={cn(
                styles.sign,
                stage !== 'flying' && styles.parked,
                stage === 'leaving' && styles.leaving,
              )}
              onPointerEnter={() => setWaiting(true)}
              onPointerLeave={() => setWaiting(false)}
              onFocus={() => setWaiting(true)}
              onBlur={() => setWaiting(false)}
            >
              <img
                src={`${ART}/placa.webp`}
                alt=""
                width={820}
                height={751}
                draggable={false}
              />
              <button
                type="button"
                aria-label={t('open')}
                className={styles.hit}
                onClick={show}
              />
              {stage === 'sign' && (
                <button
                  type="button"
                  aria-label={t('dismiss')}
                  onClick={() => {
                    markSeen()
                    setStage('leaving')
                  }}
                  className={cn(
                    styles.close,
                    'group grid size-11 place-items-center focus-visible:outline-none',
                  )}
                >
                  <span className="grid size-7 place-items-center rounded-full bg-[#1a0b47] text-white ring-2 ring-white/70 group-hover:bg-[#5a2be2] group-focus-visible:ring-4 group-focus-visible:ring-white">
                    <X aria-hidden className="size-4" />
                  </span>
                </button>
              )}
            </div>
            {/* eslint-enable @next/next/no-img-element */}
          </div>,
          document.body,
        )}
      <ChangelogDialog
        open={open}
        onOpenChange={setOpen}
        onClosed={() => {
          opener.current?.focus()
          opener.current = null
        }}
      />
    </>
  )
}
