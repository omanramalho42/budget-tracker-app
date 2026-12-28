'use client'

import { useEffect, useRef, useState } from 'react'
import { useTranslations } from 'next-intl'

import { untilNewYear } from '@/lib/new-year'
import { cn } from '@/lib/utils'

import styles from './reveillon-banner.module.css'
import { drawBackdrop, drawLife, type Scene } from './reveillon-scene'

/** Tamanho de um pixel do desenho; o mesmo `--px` do CSS. */
const PX = 4
/** Poucos quadros por segundo combinam com pixels e poupam bateria. */
const FRAME_MS = 80
const WIDE = 1024

/** Algarismos de 5 por 7, uma linha por texto. */
const DIGITS: Record<string, string> = {
  0: '01110 10001 10011 10101 11001 10001 01110',
  1: '00100 01100 00100 00100 00100 00100 01110',
  2: '01110 10001 00001 00110 01000 10000 11111',
  3: '11110 00001 00001 01110 00001 00001 11110',
  4: '00010 00110 01010 10010 11111 00010 00010',
  5: '11111 10000 11110 00001 00001 10001 01110',
  6: '01110 10000 10000 11110 10001 10001 01110',
  7: '11111 00001 00010 00100 01000 01000 01000',
  8: '01110 10001 10001 01110 10001 10001 01110',
  9: '01110 10001 10001 01111 00001 00001 01110',
  '-': '00000 00000 00000 01110 00000 00000 00000',
  ':': '0 0 1 0 1 0 0',
}

function PixelText({ text, className }: { text: string; className?: string }) {
  let x = 0
  const rects = Array.from(text).flatMap((char) => {
    const rows = DIGITS[char].split(' ')
    const left = x
    x += rows[0].length + 1
    return rows.flatMap((row, y) =>
      Array.from(row).flatMap((on, i) =>
        on === '1' ? [{ x: left + i, y }] : [],
      ),
    )
  })
  return (
    <svg
      aria-hidden
      viewBox={`0 0 ${x - 1} 7`}
      className={cn(styles.digits, className)}
    >
      {rects.map((rect) => (
        <rect
          key={`${rect.x}-${rect.y}`}
          {...rect}
          width={0.86}
          height={0.86}
        />
      ))}
    </svg>
  )
}

function useCountdown(year: number) {
  // undefined até montar: o relógio do servidor não é o de quem vê
  const [left, setLeft] = useState<ReturnType<typeof untilNewYear>>()
  useEffect(() => {
    const tick = () => setLeft(untilNewYear(year))
    tick()
    const timer = window.setInterval(tick, 1000)
    return () => window.clearInterval(timer)
  }, [year])
  return left
}

/** A praia animada; parada para quem prefere menos movimento. */
function Beach() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    const backdrop = document.createElement('canvas')
    const back = backdrop.getContext('2d')
    if (!canvas || !ctx || !back) return
    const still = window.matchMedia('(prefers-reduced-motion: reduce)')
    let scene: Scene | null = null
    let frame = 0
    let last = 0
    let visible = false

    const draw = (time: number) => {
      if (!scene) return
      ctx.drawImage(backdrop, 0, 0)
      drawLife(ctx, scene, time)
    }
    const loop = (now: number) => {
      frame = requestAnimationFrame(loop)
      if (now - last < FRAME_MS) return
      last = now
      draw(now / 1000)
    }
    const update = () => {
      cancelAnimationFrame(frame)
      // um instante com fogos abertos
      if (still.matches) draw(12.4)
      else if (visible) frame = requestAnimationFrame(loop)
    }
    const resize = () => {
      const { width, height } = canvas.getBoundingClientRect()
      const cols = Math.ceil(width / PX)
      const rows = Math.ceil(height / PX)
      if (!cols || !rows) return
      const wide = window.innerWidth >= WIDE
      scene = {
        cols,
        rows,
        from: wide ? Math.round(cols * 0.42) : 0,
        // o letreiro tem 336 px e fica a 88 px da borda
        board: wide ? cols - Math.round((336 + 88) / PX) : null,
      }
      canvas.width = backdrop.width = cols
      canvas.height = backdrop.height = rows
      drawBackdrop(back, scene)
      draw(12.4)
      update()
    }
    const size = new ResizeObserver(resize)
    const seen = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      update()
    })
    size.observe(canvas)
    seen.observe(canvas)
    still.addEventListener('change', update)
    return () => {
      cancelAnimationFrame(frame)
      size.disconnect()
      seen.disconnect()
      still.removeEventListener('change', update)
    }
  }, [])
  return <canvas ref={ref} aria-hidden className={styles.scene} />
}

/** Contagem para o Ano Novo sobre os planos, com a economia do anual. */
export function ReveillonBanner({
  year,
  percent,
  onYearly,
}: {
  year: number
  /** Quanto o plano anual custa a menos; 0 sem preços para comparar. */
  percent: number
  onYearly: () => void
}) {
  const t = useTranslations('Reveillon')
  const left = useCountdown(year)
  const arrived = left === null
  const units = (['days', 'hours', 'minutes', 'seconds'] as const).map(
    (unit) => ({
      unit,
      text: left ? String(left[unit]).padStart(2, '0') : '--',
    }),
  )
  return (
    <section
      aria-label={t('label', { year })}
      className={cn(
        styles.banner,
        'relative mx-auto mt-10 flex max-w-6xl flex-col gap-7 overflow-hidden rounded-[1.75rem] bg-[#16073a] px-5 pb-44 pt-7 sm:px-8 lg:min-h-60 lg:flex-row lg:justify-between lg:gap-10 lg:pb-8 lg:pr-[88px]',
      )}
    >
      <Beach />
      <div className="lg:max-w-[50%] lg:self-center lg:pb-10">
        <h3 className="text-balance text-3xl font-black uppercase leading-[1.05] tracking-tight sm:text-4xl lg:text-[2rem]">
          <span className="block text-[#ffd84d]">
            {t(arrived ? 'titleArrived' : 'title', { year })}
          </span>
          {percent > 0 ? t('saving', { percent }) : t('plan')}
        </h3>
        <button
          type="button"
          onClick={onYearly}
          className="mt-5 inline-flex min-h-12 items-center justify-center rounded-2xl bg-[#ff8a2b] px-5 text-base font-bold text-[#1a0b47] transition-colors hover:bg-[#ffa65c] focus-visible:outline focus-visible:outline-4 focus-visible:outline-white"
        >
          {t('seeYearly')}
        </button>
      </div>
      <div
        className={cn(
          styles.board,
          'mx-1 shrink-0 self-stretch p-4 text-center sm:w-[336px] sm:self-center lg:mx-0 lg:mt-3 lg:w-[336px] lg:self-start',
        )}
      >
        <p className="text-sm font-extrabold uppercase tracking-wide text-[#fff6e9]">
          {t(arrived ? 'happy' : 'arrivesIn', { year })}
        </p>
        {arrived ? (
          <PixelText text={String(year)} className="mx-auto mt-3 h-14" />
        ) : (
          <div
            role="timer"
            aria-label={
              left
                ? t('remaining', { days: left.days, hours: left.hours })
                : undefined
            }
          >
            <PixelText
              text={units.map(({ text }) => text).join(':')}
              className="mt-3 w-full"
            />
            <div
              aria-hidden
              className="mt-2 grid grid-cols-4 text-xs font-semibold text-violet-200"
            >
              {units.map(({ unit }) => (
                <span key={unit}>{t(unit)}</span>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
