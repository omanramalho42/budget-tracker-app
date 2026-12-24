'use client'

import { useEffect, useRef, useState, type RefObject } from 'react'
import { useLocale } from 'next-intl'

export const SPRING = 'cubic-bezier(.3,1.6,.5,1)'

export const prefersStill = () =>
  matchMedia('(prefers-reduced-motion: reduce)').matches

/** Anima, a não ser que a pessoa prefira menos movimento. */
export function play(
  target: Element | null | undefined,
  frames: Keyframe[],
  options: KeyframeAnimationOptions,
) {
  return target && !prefersStill() ? target.animate(frames, options) : null
}

/** Chama `run` na primeira vez que o elemento aparece na tela. */
export function useOnceVisible(
  target: RefObject<Element>,
  run: () => void,
  threshold = 0.45,
) {
  const latest = useRef(run)
  latest.current = run
  useEffect(() => {
    if (!target.current || prefersStill()) return
    const watcher = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return
        watcher.disconnect()
        latest.current()
      },
      { threshold },
    )
    watcher.observe(target.current)
    return () => watcher.disconnect()
  }, [target, threshold])
}

export function useBrl(digits = 2) {
  return new Intl.NumberFormat(useLocale(), {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })
}

/** Valor em reais que corre até o novo número. */
export function Amount({ value, digits }: { value: number; digits?: number }) {
  const brl = useBrl(digits)
  const [shown, setShown] = useState(value)
  const from = useRef(value)
  useEffect(() => {
    if (prefersStill()) {
      from.current = value
      setShown(value)
      return
    }
    const start = from.current
    if (start === value) return
    const began = performance.now()
    let frame = requestAnimationFrame(function step(now) {
      const p = Math.min(1, Math.max(0, (now - began) / 500))
      from.current =
        p === 1 ? value : start + (value - start) * (1 - (1 - p) ** 3)
      setShown(from.current)
      if (p < 1) frame = requestAnimationFrame(step)
    })
    return () => cancelAnimationFrame(frame)
  }, [value])
  return <>{brl.format(shown)}</>
}
