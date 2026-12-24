'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslations } from 'next-intl'

import { cn } from '@/lib/utils'

import { play, prefersStill, SPRING, useBrl } from './flow-motion'
import styles from './money-flow.module.css'

const ART = '/monny/equilibrio'
const GOAL = 2000
const START = 1500
const STEP = 100
/** Com 25% além da meta, o porquinho se fecha e recomeça. */
const LIMIT = GOAL * 1.25

/** Tamanho da arte em que as medidas abaixo foram feitas. */
const ART_WIDTH = 569
/** Rachaduras: quantos passos antes da meta e o traço. */
const CRACKS = [
  [1, 'M146.2 186.2L141.6 201.8L137 219.4L132.5 239.5'],
  [
    2,
    'M259.9 275.7L237.4 289L215.9 301.1L198 290L182.1 278.7L168.5 267.6L156.9 257.1L144.8 248.1L132.3 239.9L114.4 249.3L96.6 258.9',
  ],
  [
    3,
    'M96.6 258.9L79.4 268.6L63.4 278.2L49.2 287.4L37 295.9L30.6 279.1L26.1 261.7L23.6 244L23.3 226.5L25 209.5L28.6 193.4L22.6 198.5L18.5 204',
  ],
  [3, 'M501.8 198.1L500.5 185.8L497 175.1L506.7 182.5L514.2 190.4'],
  [
    3,
    'M132.6 89.7L120.4 94.6L104.9 105.3L89.4 117.5L74.1 131.8L58.8 148.5L43.7 168.3L28.8 193',
  ],
] as const
/** Cacos: esquerda, topo e largura em %, para onde voam e quanto giram. */
const SHARDS = [
  [48.682, 0.0, 43.058, 90, -190, 110],
  [40.422, 6.003, 37.083, 30, -230, -150],
  [2.636, 5.857, 43.585, -90, -200, -200],
  [3.866, 8.492, 42.355, -170, -110, -150],
  [19.684, 5.857, 68.717, -60, -150, -120],
] as const
/** A moeda some na fenda (inteiro) ou atrás da borda da frente (aberto). */
const SLOT = [
  [0, -400],
  [569, -400],
  [569, 77.2],
  [332.7, 80.2],
  [205.8, 33.7],
  [0, 33.7],
]
const RIM = [
  [0, -400],
  [18.5, 204.0],
  [22.6, 198.5],
  [23.3, 226.5],
  [23.6, 244.0],
  [25.0, 209.5],
  [26.1, 261.7],
  [28.6, 193.4],
  [30.6, 279.1],
  [37.0, 295.9],
  [49.2, 287.4],
  [63.4, 278.2],
  [79.4, 268.6],
  [96.6, 258.9],
  [114.4, 249.3],
  [132.3, 239.9],
  [144.8, 248.1],
  [156.9, 257.1],
  [168.5, 267.6],
  [182.1, 278.7],
  [198.0, 290.0],
  [215.9, 301.1],
  [237.4, 289.0],
  [259.9, 275.7],
  [282.7, 261.4],
  [304.9, 246.8],
  [325.8, 232.5],
  [344.6, 218.9],
  [367.1, 225.5],
  [390.6, 232.6],
  [414.3, 239.8],
  [437.7, 247.0],
  [459.7, 254.0],
  [479.8, 260.5],
  [489.7, 243.7],
  [496.7, 227.4],
  [497.0, 175.1],
  [500.5, 185.8],
  [500.7, 212.1],
  [501.8, 198.1],
  [506.7, 182.5],
  [514.2, 190.4],
  [569, 190.4],
  [569, -400],
]

const CONFETTI = ['#5a2be2', '#6ff0d0', '#fff', '#1a0b47', '#ffd9b0', '#ff5fa2']
const random = (min: number, max: number) => min + Math.random() * (max - min)

/** Confetes que saem do porquinho e caem pelo cartão. */
function throwConfetti(canvas: HTMLCanvasElement, pig: HTMLElement) {
  const g = canvas.getContext('2d')
  if (!g || prefersStill()) return
  const from = pig.getBoundingClientRect()
  const box = canvas.getBoundingClientRect()
  const x = from.left - box.left + from.width * 0.45
  const y = from.top - box.top + from.height * 0.25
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

/** Racha na meta. Acima dela, a barra fica cheia, muda de cor e passa de 100%. */
export function PiggyBank() {
  const t = useTranslations('Landing')
  const brl = useBrl(0)
  const pig = useRef<HTMLDivElement>(null)
  const confetti = useRef<HTMLCanvasElement>(null)
  const timers = useRef<number[]>([])
  /** Guardado, contando moedas que ainda estão caindo. */
  const total = useRef(START)
  const [saved, setSaved] = useState(START)
  const [open, setOpen] = useState(false)
  const [glad, setGlad] = useState(false)
  const [restarting, setRestarting] = useState(false)

  const after = useCallback((ms: number, run: () => void) => {
    timers.current.push(window.setTimeout(run, ms))
  }, [])
  useEffect(() => {
    const pending = timers
    return () => pending.current.forEach(clearTimeout)
  }, [])

  // pisca de vez em quando, só com o cartão na tela
  useEffect(() => {
    if (prefersStill()) return
    let blinking = 0
    const watcher = new IntersectionObserver((entries) => {
      clearInterval(blinking)
      if (!entries[entries.length - 1].isIntersecting) return
      blinking = window.setInterval(() => {
        setGlad(true)
        after(150, () => setGlad(false))
      }, 3600)
    })
    watcher.observe(pig.current!)
    return () => {
      watcher.disconnect()
      clearInterval(blinking)
    }
  }, [after])

  const squash = () =>
    pig.current
      ?.querySelectorAll('[data-body]')
      .forEach((body) =>
        play(
          body,
          [
            { transform: 'none' },
            { transform: 'scale(1.07,.91)', offset: 0.25 },
            { transform: 'scale(.97,1.04)', offset: 0.55 },
            { transform: 'none' },
          ],
          { duration: 520, easing: 'ease-out' },
        ),
      )
  const smile = () => {
    setGlad(true)
    after(900, () => setGlad(false))
  }
  /** Os cacos voam; `back` os traz de volta. */
  const scatter = (back = false) =>
    pig.current?.querySelectorAll('[data-shard]').forEach((shard, i) => {
      const [, , , x, y, turn] = SHARDS[i]
      const visibility = 'visible'
      play(
        shard,
        [
          {
            visibility,
            transform: 'none',
            opacity: 1,
            easing: 'cubic-bezier(.1,.7,.4,1)',
          },
          {
            visibility,
            transform: `translate(${x * 0.6}px,${y * 0.6}px) rotate(${turn * 0.5}deg)`,
            opacity: 1,
            offset: 0.42,
            easing: 'cubic-bezier(.6,0,.9,.6)',
          },
          {
            visibility,
            transform: `translate(${x * 1.1}px,240px) rotate(${turn}deg)`,
            opacity: 0,
          },
        ],
        {
          duration: back ? 750 : 1100,
          direction: back ? 'reverse' : 'normal',
        },
      )
    })

  function land(amount: number) {
    setSaved(amount)
    squash()
    if (amount === GOAL) {
      setOpen(true)
      scatter()
      throwConfetti(confetti.current!, pig.current!)
    } else smile()
    if (amount < LIMIT) return
    after(1500, () => {
      scatter(true)
      after(prefersStill() ? 0 : 740, () => {
        total.current = START
        setSaved(START)
        setOpen(false)
        setRestarting(false)
        squash()
        smile()
      })
    })
  }

  function save() {
    if (total.current >= LIMIT) return
    total.current += STEP
    const amount = total.current
    if (amount >= LIMIT) setRestarting(true)
    if (prefersStill()) return land(amount)
    const scale = pig.current!.offsetWidth / ART_WIDTH
    const cracked = amount > GOAL
    const drop = document.createElement('div')
    drop.className = styles.drop
    drop.style.setProperty(
      '--cut',
      `polygon(${(cracked ? RIM : SLOT)
        .map(([x, y]) => `${x * scale}px ${Math.max(0, y * scale + 90)}px`)
        .join()})`,
    )
    const coin = document.createElement('img')
    coin.src = `${ART}/moeda.webp`
    coin.alt = ''
    drop.append(coin)
    pig.current!.append(drop)
    const bottom = 90 + (cracked ? 200 : SLOT[2][1]) * scale
    const fall = coin.animate(
      [
        {
          transform: 'translateY(0) rotate(-24deg) scale(.5)',
          opacity: 0,
          easing: 'ease-out',
        },
        {
          transform: 'translateY(14px) rotate(-10deg)',
          opacity: 1,
          offset: 0.35,
          easing: 'cubic-bezier(.5,0,.9,.6)',
        },
        {
          transform: `translateY(${bottom + 20}px) rotate(14deg)`,
          opacity: 1,
        },
      ],
      { duration: 560 },
    )
    fall.onfinish = () => {
      drop.remove()
      if (pig.current) land(amount)
    }
  }

  const beyond = saved > GOAL
  /** Passos até a meta, somados de 4: a partir de 1 aparecem rachaduras. */
  const damage = (saved - GOAL) / STEP + 4
  return (
    <>
      <div>
        <h3>{t('goalsTitle')}</h3>
        <p>{t('goalsText')}</p>
      </div>
      <canvas ref={confetti} className={styles.fx} aria-hidden />
      <div className={styles.demo}>
        <div
          ref={pig}
          aria-hidden
          className={cn(styles.pig, open && styles.open, glad && styles.glad)}
        >
          {/* eslint-disable @next/next/no-img-element */}
          <div data-body className={styles.whole}>
            <img
              className={cn(styles.full, styles.calm)}
              src={`${ART}/porco-inteiro.webp`}
              loading="lazy"
              alt=""
            />
            <img
              className={cn(styles.full, styles.happy)}
              src={`${ART}/porco-feliz.webp`}
              loading="lazy"
              alt=""
            />
            <svg className={styles.crack} viewBox="0 0 569 683">
              {CRACKS.map(([from, line]) => (
                <path
                  key={line}
                  pathLength={1}
                  d={line}
                  className={cn(damage >= from && styles.on)}
                />
              ))}
            </svg>
          </div>
          <div data-body className={styles.shell}>
            <img
              className={styles.full}
              src={`${ART}/porco-aberto.webp`}
              loading="lazy"
              alt=""
            />
          </div>
          <div className={styles.shards}>
            {SHARDS.map(([left, top, width], i) => (
              <img
                key={i}
                data-shard
                src={`${ART}/porco-caco${i}.webp`}
                loading="lazy"
                alt=""
                style={{
                  left: `${left}%`,
                  top: `${top}%`,
                  width: `${width}%`,
                }}
              />
            ))}
          </div>
          {/* eslint-enable @next/next/no-img-element */}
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
