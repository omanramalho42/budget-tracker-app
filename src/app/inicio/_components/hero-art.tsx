'use client'

import { useEffect, useRef, useState } from 'react'
import { useMotionValueEvent, type MotionValue } from 'framer-motion'
import { useTranslations } from 'next-intl'

import { cn } from '@/lib/utils'

import type { Scene } from './scene'

/** A imagem do Monny aparece na hora; a cena 3D a substitui quando carrega. */
export function HeroArt({
  body,
  progress,
}: {
  body: string
  progress: MotionValue<number>
}) {
  const t = useTranslations('Landing')
  const canvas = useRef<HTMLCanvasElement>(null)
  const scene = useRef<Scene | null>(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    let gone = false
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    import('./scene')
      .then(({ startScene }) =>
        gone ? null : startScene(canvas.current!, { body, still }),
      )
      .then((started) => {
        if (!started) return
        if (gone) return started.destroy()
        scene.current = started
        setReady(true)
      })
      // sem WebGL, fica a imagem
      .catch((error) => console.warn('Cena 3D indisponível', error))
    return () => {
      gone = true
      scene.current?.destroy()
      scene.current = null
    }
  }, [body])
  useMotionValueEvent(progress, 'change', (value) =>
    scene.current?.setScroll(value),
  )

  return (
    <button
      type="button"
      aria-label={t('spin')}
      onClick={() => scene.current?.spin()}
      className="relative block aspect-square w-full touch-manipulation rounded-full focus-visible:outline focus-visible:outline-4 focus-visible:outline-white"
    >
      <span
        aria-hidden
        className="absolute inset-[9%] rounded-full bg-[radial-gradient(circle_at_32%_26%,#ffb869,#ff8a2b_52%,#f56a0a)]"
      />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={body}
        alt=""
        width={960}
        height={868}
        fetchPriority="high"
        className={cn(
          'absolute inset-[16%] h-[68%] w-[68%] object-contain transition-opacity duration-300',
          ready && 'opacity-0',
        )}
      />
      <canvas
        ref={canvas}
        aria-hidden
        className={cn(
          'pointer-events-none absolute -inset-[14%] size-[128%] transition-opacity duration-300',
          !ready && 'opacity-0',
        )}
      />
    </button>
  )
}
