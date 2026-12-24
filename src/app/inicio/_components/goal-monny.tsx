'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslations } from 'next-intl'

import { cn } from '@/lib/utils'

import { play, prefersStill, useBrl } from './flow-motion'
import styles from './money-flow.module.css'
import type { MealPose, MonnyMeal } from './monny-meal'
import { playSound } from './sounds'

const ART = '/monny/meta'
const GOAL = 2000
const START = 1500
const STEP = 100
/** Com 25% além da meta, o Monny digere tudo e recomeça. */
const LIMIT = GOAL * 1.25

const CONFETTI = ['#5a2be2', '#6ff0d0', '#fff', '#1a0b47', '#ffd9b0', '#ff5fa2']
const random = (min: number, max: number) => min + Math.random() * (max - min)

/** Confetes que saem do Monny e caem pelo cartão. */
function throwConfetti(canvas: HTMLCanvasElement, from: DOMRect) {
  const g = canvas.getContext('2d')
  if (!g || prefersStill()) return
  const box = canvas.getBoundingClientRect()
  const x = from.left - box.left + from.width * 0.5
  const y = from.top - box.top + from.height * 0.3
  let bits = Array.from({ length: 130 }, (_, i) => {
    const speed = random(260, 900)
    const angle = random(-2.75, -0.4)
    return {
      x: x + random(-40, 40),
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      turn: random(0, 6),
      spin: random(-9, 9),
      size: random(8, 14),
      color: CONFETTI[i % CONFETTI.length],
    }
  })
  const ratio = Math.min(2, devicePixelRatio || 1)
  canvas.width = box.width * ratio
  canvas.height = box.height * ratio
  g.setTransform(ratio, 0, 0, ratio, 0, 0)
  let last = performance.now()
  requestAnimationFrame(function draw(now) {
    const dt = Math.min(0.034, Math.max(0, now - last) / 1000)
    last = now
    g.clearRect(0, 0, box.width, box.height)
    bits = bits.filter((bit) => {
      const drag = 1 - 1.5 * dt
      bit.vx *= drag
      bit.vy = (bit.vy + 620 * dt) * drag
      bit.x += bit.vx * dt
      bit.y += bit.vy * dt
      bit.turn += bit.spin * dt
      g.save()
      g.translate(bit.x, bit.y)
      g.rotate(bit.turn)
      g.scale(1, Math.cos(bit.turn * 2.3 + bit.size))
      g.fillStyle = bit.color
      g.fillRect(-bit.size / 2, -bit.size * 0.3, bit.size, bit.size * 0.6)
      g.restore()
      return bit.y < box.height + 40
    })
    if (bits.length && canvas.isConnected) requestAnimationFrame(draw)
  })
}

/** Uma moeda que voa por cima do cartão, em pixels a partir do palco. */
function tossCoin(
  stage: HTMLElement,
  from: readonly [number, number],
  to: readonly [number, number],
  { rise, size, duration }: { rise: number; size: number[]; duration: number },
) {
  const coin = document.createElement('img')
  coin.src = `${ART}/moeda.webp`
  coin.alt = ''
  coin.className = styles.coin
  stage.append(coin)
  const frames = Array.from({ length: 19 }, (_, i) => {
    const p = i / 18
    const x = from[0] + (to[0] - from[0]) * p
    const y = from[1] + (to[1] - from[1]) * p - 4 * rise * p * (1 - p)
    const scale = size[0] + (size[1] - size[0]) * p
    return {
      transform: `translate(${x}px,${y}px) rotate(${p * 420}deg) scale(${scale})`,
    }
  })
  const flight = coin.animate(frames, { duration, fill: 'forwards' })
  flight.onfinish = () => coin.remove()
  return flight.finished.catch(() => {})
}

/** Come o que é guardado. Cheio na meta, acima dela cospe o que sobra. */
export function GoalMonny() {
  const t = useTranslations('Landing')
  const brl = useBrl(0)
  const stage = useRef<HTMLDivElement>(null)
  const confetti = useRef<HTMLCanvasElement>(null)
  const meal = useRef<MonnyMeal | null>(null)
  const timers = useRef<number[]>([])
  const acting = useRef(0)
  /** Guardado, contando moedas que ainda estão no ar. */
  const total = useRef(START)
  const [saved, setSaved] = useState(START)
  const [restarting, setRestarting] = useState(false)

  const after = useCallback((ms: number, run: () => void) => {
    const timer = window.setTimeout(run, ms)
    timers.current.push(timer)
    return timer
  }, [])
  useEffect(() => {
    const control = new AbortController()
    const { signal } = control
    // as artes só são baixadas quando o cartão está chegando
    const watcher = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return
        watcher.disconnect()
        import('./monny-meal')
          .then(({ createMeal }) => {
            if (signal.aborted) return
            meal.current = createMeal(stage.current!, {
              still: prefersStill(),
              signal,
            })
            meal.current.fill((total.current - START) / (GOAL - START))
          })
          .catch((error) =>
            console.warn('Animação da meta indisponível', error),
          )
      },
      { rootMargin: '80% 0px' },
    )
    watcher.observe(stage.current!)
    const pending = timers
    return () => {
      watcher.disconnect()
      control.abort()
      meal.current = null
      pending.current.forEach(clearTimeout)
    }
  }, [])

  /** Faz uma pose por um tempo e depois descansa em outra. */
  function act(pose: MealPose, ms: number, then: MealPose) {
    clearTimeout(acting.current)
    meal.current?.pose(pose)
    acting.current = after(ms, () => meal.current?.pose(then))
  }
  function burp() {
    playSound('burp')
    stage.current?.querySelectorAll('[data-puff]').forEach((puff, i) => {
      const [x, y] = meal.current?.point('arroto', 545, 330) ?? [0, 0]
      const angle = (-50 + i * 38) * (Math.PI / 180)
      const at = (far: number, scale: number) =>
        `translate(${x + Math.cos(angle) * far}px,${y + Math.sin(angle) * far}px) scale(${scale})`
      play(
        puff,
        [
          { transform: at(0, 0.2), opacity: 0 },
          { transform: at(20, 1), opacity: 1, offset: 0.35 },
          { transform: at(38, 1.25), opacity: 0 },
        ],
        { duration: 950, delay: i * 110, easing: 'ease-out' },
      )
    })
  }
  function spit(count: number) {
    const from = meal.current?.point('cospe', 382, 372)
    if (!from || prefersStill()) return
    for (let i = 0; i < count; i++)
      after(120 + i * 130, () => {
        const box = stage.current
        if (!box) return
        void tossCoin(
          box,
          from,
          [box.clientWidth + 40, box.clientHeight * (0.45 + i * 0.12)],
          { rise: 120 - i * 14, size: [0.45, 1], duration: 760 },
        )
      })
  }

  function land(amount: number) {
    setSaved(amount)
    meal.current?.fill(Math.min(1, (amount - START) / (GOAL - START)))
    meal.current?.gulp()
    if (amount <= GOAL) playSound('munch')
    if (amount < GOAL) return act('come', 1300, 'leve')
    if (amount === GOAL) {
      // fora de `act`: a próxima moeda troca a pose, mas não cancela a festa
      after(750, () => {
        burp()
        playSound('party', 0.25)
        if (confetti.current && stage.current)
          throwConfetti(confetti.current, stage.current.getBoundingClientRect())
      })
      return act('come', 750, 'arroto')
    }
    act('cospe', amount < LIMIT ? 1150 : 1500, 'arroto')
    spit(amount < LIMIT ? 1 : 4)
    playSound(amount < LIMIT ? 'spit' : 'spitMany', 0.12)
    if (amount < LIMIT) return
    after(1500, () => {
      // digeriu: a barriga murcha e a meta recomeça
      burp()
      after(prefersStill() ? 0 : 900, () => {
        total.current = START
        setSaved(START)
        setRestarting(false)
        meal.current?.fill(0)
        meal.current?.pose('leve')
        meal.current?.gulp()
      })
    })
  }

  function save() {
    if (total.current >= LIMIT) return
    total.current += STEP
    const amount = total.current
    playSound('coinIn')
    if (amount >= LIMIT) setRestarting(true)
    const box = stage.current!
    const mouth = meal.current?.point(
      amount > GOAL ? 'arroto' : 'leve',
      318,
      380,
    )
    if (!mouth || prefersStill()) return land(amount)
    void tossCoin(box, [box.clientWidth * 0.12, box.clientHeight + 60], mouth, {
      rise: box.clientHeight * 0.55,
      size: [1, 0.5],
      duration: 620,
    }).then(() => {
      if (stage.current) land(amount)
    })
  }

  const beyond = saved > GOAL
  return (
    <>
      <div>
        <h3>{t('goalsTitle')}</h3>
        <p>{t('goalsText')}</p>
      </div>
      <canvas ref={confetti} className={styles.fx} aria-hidden />
      <div className={styles.demo}>
        <div ref={stage} aria-hidden className={styles.meal}>
          {[0, 1, 2].map((puff) => (
            <svg
              key={puff}
              data-puff
              viewBox="0 0 48 34"
              className={styles.puff}
            >
              <path d="M12 30a9 9 0 0 1-1-18 12 12 0 0 1 22-3 10.5 10.5 0 0 1 3 21z" />
            </svg>
          ))}
        </div>
        <p className={styles.goal}>
          <span>
            {t(
              beyond ? 'pigBeyond' : saved === GOAL ? 'pigReached' : 'pigGoal',
            )}
          </span>
          <span className={styles.num} aria-live="polite">
            {t('noteLimitText', {
              spent: brl.format(saved),
              limit: brl.format(GOAL),
            })}
          </span>
        </p>
        <div className={cn(styles.track, beyond && styles.over)} aria-hidden>
          <i
            className={styles.num}
            style={{ '--p': Math.min(1, saved / GOAL) } as React.CSSProperties}
          >
            {Math.round((saved / GOAL) * 100)}%
          </i>
        </div>
        <button
          type="button"
          onClick={save}
          disabled={restarting}
          className={styles.cta}
        >
          {restarting
            ? t('pigRestart')
            : t(saved >= GOAL ? 'pigSaveMore' : 'pigSave', {
                amount: brl.format(STEP),
              })}
        </button>
      </div>
    </>
  )
}
