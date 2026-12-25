'use client'

import { useEffect, useRef } from 'react'

import { play } from './flow-motion'

const LAYER = 'absolute inset-0 h-full w-full'
/** Pedacinhos de papel: para onde caem, em % da largura, e quanto giram. */
const CRUMBS = [
  [-34, 200],
  [-16, -160],
  [12, 240],
  [30, -220],
  [44, 180],
] as const

/** O Monny mordendo a próxima nota. Mastiga de tempos em tempos. */
export function ReceiptMonny({ className }: { className?: string }) {
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const root = box.current!
    const [body, paper, front, ...crumbs] = Array.from(
      root.querySelectorAll('[data-layer]'),
    )
    const munch = () => {
      const bites = { duration: 300, iterations: 4, easing: 'ease-in-out' }
      for (const layer of [body, front])
        play(
          layer,
          [
            { transform: 'none' },
            { transform: 'scale(1.012,.985)' },
            { transform: 'none' },
          ],
          bites,
        )
      play(
        paper,
        [
          { transform: 'none' },
          { transform: 'translateY(-1.2%) rotate(-.5deg)' },
          { transform: 'none' },
        ],
        bites,
      )
      const width = root.clientWidth
      crumbs.forEach((crumb, i) => {
        const [side, turn] = CRUMBS[i]
        const x = (side / 100) * width
        play(
          crumb,
          [
            { transform: 'none', opacity: 1, easing: 'ease-out' },
            {
              transform: `translate(${x * 0.6}px,${-width * 0.07}px) rotate(${turn / 2}deg)`,
              opacity: 1,
              offset: 0.3,
              easing: 'ease-in',
            },
            {
              transform: `translate(${x}px,${width * 0.75}px) rotate(${turn}deg)`,
              opacity: 0,
            },
          ],
          { duration: 1100, delay: 120 + i * 190 },
        )
      })
    }
    let timer = 0
    const watcher = new IntersectionObserver(
      (entries) => {
        clearInterval(timer)
        if (!entries[entries.length - 1].isIntersecting) return
        munch()
        timer = window.setInterval(munch, 3400)
      },
      { threshold: 0.4 },
    )
    watcher.observe(root)
    return () => {
      watcher.disconnect()
      clearInterval(timer)
    }
  }, [])

  return (
    <div ref={box} className={className}>
      <div className="relative aspect-[611/944] [&>*]:origin-bottom">
        {/* eslint-disable @next/next/no-img-element */}
        <img
          data-layer
          src="/monny/meta/come.webp"
          alt=""
          loading="lazy"
          className={LAYER}
        />
        <img
          data-layer
          src="/monny/nota/papel.webp"
          alt=""
          loading="lazy"
          className={LAYER}
        />
        <img
          data-layer
          src="/monny/nota/frente.webp"
          alt=""
          loading="lazy"
          className={LAYER}
        />
        {/* eslint-enable @next/next/no-img-element */}
        {CRUMBS.map(([side]) => (
          <span
            key={side}
            data-layer
            aria-hidden
            className="absolute left-[54%] top-[39%] h-[1.6%] w-[3.4%] !origin-center rounded-[2px] bg-[#fffdf8] opacity-0"
          />
        ))}
      </div>
    </div>
  )
}
