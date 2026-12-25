'use client'

import { useEffect, useRef } from 'react'
import { useReducedMotion } from 'framer-motion'

import type { PoseName } from '@/app/inicio/_components/monny-poses'

/** O que o Monny faz na ilha. */
export type Act = {
  pose: PoseName
  /** Dedos batendo no celular. */
  typing?: boolean
  /** Cada número novo é um pulo de alegria. */
  beat?: number
}

type Puppet = ReturnType<
  (typeof import('@/app/inicio/_components/monny-poses'))['createMonny']
>

/** O mesmo Monny da conversa, vivo na ilha. Só é baixado perto da tela. */
export function WorldMonny({ pose, typing = false, beat = 0 }: Act) {
  const stage = useRef<HTMLDivElement>(null)
  const puppet = useRef<Puppet | null>(null)
  const act = useRef({ pose, typing, beat })
  const still = useReducedMotion() ?? false

  useEffect(() => {
    const element = stage.current
    if (!element) return
    const control = new AbortController()
    const { signal } = control
    const start = async () => {
      const { createMonny } =
        await import('@/app/inicio/_components/monny-poses')
      if (signal.aborted) return
      const monny = createMonny(element, { still, signal, targetX: () => 0 })
      await monny.prepare()
      if (signal.aborted) return
      puppet.current = monny
      monny.setPose(act.current.pose)
      monny.setTyping(act.current.typing)
      monny.jump(46, 0.5)
      element.style.opacity = '1'
    }
    const near = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return
        near.disconnect()
        start().catch((error) =>
          console.warn('Monny da ilha indisponível', error),
        )
      },
      { rootMargin: '400px' },
    )
    near.observe(element)
    return () => {
      near.disconnect()
      control.abort()
      puppet.current = null
    }
  }, [still])

  useEffect(() => {
    const before = act.current
    act.current = { pose, typing, beat }
    const monny = puppet.current
    if (!monny) return
    if (pose !== before.pose) monny.setPose(pose)
    monny.setTyping(typing)
    if (beat !== before.beat) {
      monny.jump(40, 0.45)
      monny.cheer()
    }
  }, [pose, typing, beat])

  return (
    <div
      ref={stage}
      className="size-full opacity-0 transition-opacity duration-200 [&>canvas]:size-full [&>img]:size-full [&>img]:object-contain [&>img]:object-bottom"
    />
  )
}
