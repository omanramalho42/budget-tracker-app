'use client'

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { useTranslations } from 'next-intl'

import { cn } from '@/lib/utils'

import {
  Amount,
  play,
  prefersStill,
  SPRING,
  useBrl,
  useOnceVisible,
} from './flow-motion'
import styles from './money-flow.module.css'
import { playSound } from './sounds'

const ART = '/monny/equilibrio'
const ENTRIES = [
  { key: 'flowSalary', value: 3200, income: true },
  { key: 'flowFreelance', value: 1200, income: true },
  { key: 'flowRent', value: 1350, income: false },
  { key: 'flowBill', value: 867.4, income: false },
  { key: 'flowGroceries', value: 92.99, income: false },
  // o curinga: com ele e sem as receitas, o Monny tomba
  { key: 'flowParties', value: 980, income: false },
] as const
const JOKER = ENTRIES.length - 1
const EXPENSES = ENTRIES.filter(({ income }) => !income).length
/** Giro de cada etiqueta espalhada no chão. */
const SCATTER = [-9, 6, -4, 11, -7, 5]

const sum = (ids: number[], income: boolean) =>
  ids.reduce(
    (total, id) =>
      total + (ENTRIES[id].income === income ? ENTRIES[id].value : 0),
    0,
  )

/** Entradas em uma mão do Monny, saídas na outra. Se pesa demais, ele cai. */
export function FlowStage() {
  const t = useTranslations('Landing')
  const brl = useBrl()
  const stage = useRef<HTMLDivElement>(null)
  const figure = useRef<HTMLDivElement>(null)
  const hold = useRef<HTMLDivElement>(null)
  const chips = useRef<(HTMLButtonElement | null)[]>([])
  const moving = useRef(new Map<number, () => void>())
  const [placed, setPlaced] = useState([0, 1, 2, 3, 4])
  /** Etiquetas no ar, que ainda não contam no saldo. */
  const [flying, setFlying] = useState<number[]>([])

  const landed = placed.filter((id) => !flying.includes(id))
  const income = sum(landed, true)
  const expense = sum(landed, false)
  const down =
    expense > income &&
    landed.filter((id) => !ENTRIES[id].income).length === EXPENSES
  const lean = Math.max(-1, Math.min(1, (expense - income) / 4400)) * 7
  const tilt = { transform: down ? 'none' : `rotate(${lean}deg)` }

  const put = useCallback((id: number) => {
    setPlaced((ids) => (ids.includes(id) ? ids : [...ids, id]))
    if (!prefersStill())
      setFlying((ids) => (ids.includes(id) ? ids : [...ids, id]))
  }, [])
  const take = useCallback((id: number) => {
    moving.current.get(id)?.()
    setPlaced((ids) => ids.filter((other) => other !== id))
    setFlying((ids) => ids.filter((other) => other !== id))
  }, [])
  /** Só o clique tem som: a abertura mexe nas etiquetas sozinha. */
  const press = (id: number) => {
    playSound(ENTRIES[id].income ? 'moneyIn' : 'moneyOut')
    if (placed.includes(id)) take(id)
    else put(id)
  }
  const tagOf = (id: number) =>
    hold.current?.querySelector<HTMLElement>(`[data-tag="${id}"]`)

  /** Cada etiqueta nova voa do botão até a mão. */
  useEffect(() => {
    for (const id of flying) {
      if (moving.current.has(id)) continue
      const tag = tagOf(id)
      const chip = chips.current[id]
      if (!tag || !chip) continue
      const from = chip.getBoundingClientRect()
      const to = tag.getBoundingClientRect()
      const ghost = tag.cloneNode(true) as HTMLElement
      ghost.classList.add(styles.fly)
      ghost.style.visibility = 'visible'
      stage.current!.append(ghost)
      const top = Math.min(from.top, to.top) - 70
      const turn = ENTRIES[id].income ? -14 : 14
      const flight = ghost.animate(
        [
          {
            transform: `translate(${from.left}px,${from.top}px) scale(.8)`,
            easing: 'cubic-bezier(.2,.6,.4,1)',
          },
          {
            transform: `translate(${(from.left + to.left) / 2}px,${top}px) rotate(${turn}deg)`,
            easing: 'cubic-bezier(.6,0,.8,.5)',
          },
          { transform: `translate(${to.left}px,${to.top}px)` },
        ],
        { duration: 680 },
      )
      const stop = () => {
        flight.onfinish = null
        ghost.remove()
        moving.current.delete(id)
      }
      moving.current.set(id, stop)
      flight.onfinish = () => {
        stop()
        setFlying((ids) => ids.filter((other) => other !== id))
        play(tag, [{ scale: '1.15 .8' }, { scale: '1' }], {
          duration: 380,
          easing: SPRING,
        })
      }
    }
  }, [flying])

  /** Caído, as etiquetas ficam no chão; em pé, voltam para as mãos. */
  const placedKey = placed.join()
  useLayoutEffect(() => {
    const scatter = () => {
      const area = hold.current
      if (!area) return
      const tags = Array.from(area.querySelectorAll<HTMLElement>('[data-tag]'))
      tags.forEach((tag, i) => {
        if (!down) {
          tag.style.translate = tag.style.rotate = ''
          return
        }
        const pile = tag.parentElement!
        const shift = new DOMMatrix(getComputedStyle(pile).transform).e
        const across = tags.length > 1 ? i / (tags.length - 1) : 0.5
        const x = (area.offsetWidth - tag.offsetWidth) * across
        const y = area.offsetHeight - tag.offsetHeight * (i % 2 ? 0.8 : 1.35)
        tag.style.translate = `${x - (pile.offsetLeft + shift + tag.offsetLeft)}px ${y - (pile.offsetTop + tag.offsetTop)}px`
        tag.style.rotate = `${SCATTER[i]}deg`
      })
    }
    scatter()
    if (!down) return
    addEventListener('resize', scatter)
    return () => removeEventListener('resize', scatter)
  }, [down, placedKey])

  const wasDown = useRef(false)
  useEffect(() => {
    if (wasDown.current === down) return
    wasDown.current = down
    // o tombo começa aos 0,52 s e chega ao chão aos 0,92 s da animação
    const hush = down
      ? playSound('fall', prefersStill() ? 0 : 0.525)
      : playSound('rise', 0.2)
    const part = (name: string) =>
      figure.current?.querySelector(`[data-pose=${name}]`)
    const running = down
      ? [
          play(
            part('standing'),
            [
              { opacity: 1, transform: 'none', easing: 'ease-in-out' },
              {
                opacity: 1,
                transform: 'rotate(9deg)',
                offset: 0.14,
                easing: 'ease-in-out',
              },
              {
                opacity: 1,
                transform: 'rotate(-5deg)',
                offset: 0.26,
                easing: 'ease-in',
              },
              { opacity: 1, transform: 'rotate(24deg)', offset: 0.42 },
              { opacity: 0, transform: 'rotate(24deg)', offset: 0.421 },
              { opacity: 0, transform: 'rotate(24deg)' },
            ],
            { duration: 1250 },
          ),
          play(
            part('scared'),
            [
              { opacity: 0 },
              {
                opacity: 0,
                transform: 'rotate(18deg) scale(.86)',
                offset: 0.42,
              },
              {
                opacity: 1,
                transform: 'rotate(18deg) scale(.86)',
                offset: 0.421,
                easing: 'cubic-bezier(.5,0,.9,.6)',
              },
              {
                opacity: 1,
                transform: 'translateX(-14%) rotate(86deg) scale(.86)',
                offset: 0.74,
              },
              {
                opacity: 0,
                transform: 'translateX(-14%) rotate(86deg) scale(.86)',
                offset: 0.741,
              },
              { opacity: 0 },
            ],
            { duration: 1250 },
          ),
          play(
            part('fallen'),
            [
              { opacity: 0 },
              { opacity: 0, transform: 'scale(1.12,.72)', offset: 0.74 },
              {
                opacity: 1,
                transform: 'scale(1.12,.72)',
                offset: 0.741,
                easing: 'ease-out',
              },
              {
                opacity: 1,
                transform: 'translateY(-5%) scale(.97,1.05)',
                offset: 0.87,
                easing: 'ease-in',
              },
              { opacity: 1, transform: 'none' },
            ],
            { duration: 1250 },
          ),
          play(
            stage.current,
            [
              { transform: 'none' },
              { transform: 'translateY(9px)' },
              { transform: 'translateY(-5px)' },
              { transform: 'none' },
            ],
            { duration: 260, delay: 925 },
          ),
        ]
      : [
          play(
            part('fallen'),
            [
              { opacity: 1, transform: 'none', easing: 'ease-out' },
              { opacity: 1, transform: 'scale(1.08,.8)', offset: 0.24 },
              { opacity: 0, transform: 'scale(1.08,.8)', offset: 0.241 },
              { opacity: 0 },
            ],
            { duration: 1000 },
          ),
          play(
            part('standing'),
            [
              { opacity: 0, transform: 'rotate(48deg)' },
              { opacity: 0, transform: 'rotate(48deg)', offset: 0.24 },
              {
                opacity: 1,
                transform: 'rotate(48deg)',
                offset: 0.241,
                easing: 'cubic-bezier(.3,.6,.4,1)',
              },
              {
                opacity: 1,
                transform: 'translateY(-7%) rotate(-7deg)',
                offset: 0.6,
                easing: 'ease-in',
              },
              {
                opacity: 1,
                transform: 'scale(1.05,.94)',
                offset: 0.8,
                easing: 'ease-out',
              },
              { opacity: 1, transform: 'none' },
            ],
            { duration: 1000 },
          ),
        ]
    return () => {
      hush?.()
      running.forEach((animation) => animation?.cancel())
    }
  }, [down])

  // ao chegar na tela, três lançamentos voam para as mãos
  const intro = useRef<number[]>([])
  useOnceVisible(
    figure,
    () => {
      const ids = [1, 3, 4]
      ids.forEach(take)
      intro.current = ids.map((id, i) =>
        window.setTimeout(() => put(id), 500 + i * 650),
      )
    },
    0.6,
  )
  useEffect(() => {
    const flights = moving.current
    return () => {
      intro.current.forEach(clearTimeout)
      flights.forEach((stop) => stop())
    }
  }, [])

  const pile = (side: boolean) => (
    <div className={cn(styles.pile, side ? styles.l : styles.r)}>
      {placed
        .filter((id) => ENTRIES[id].income === side)
        .map((id) => (
          <div
            key={id}
            data-tag={id}
            className={styles.tag}
            style={{ visibility: flying.includes(id) ? 'hidden' : undefined }}
          >
            {t(ENTRIES[id].key)}
            <b className={styles.num}>
              {side ? '+' : '−'}
              {brl.format(ENTRIES[id].value)}
            </b>
          </div>
        ))}
    </div>
  )

  return (
    <div ref={stage} className={cn(styles.stage, down && styles.down)}>
      <div className={cn(styles.sum, styles.in)}>
        <p>{t('flowIn')}</p>
        <strong className={styles.num}>
          <Amount value={income} />
        </strong>
      </div>
      <div className={styles.monny}>
        <div className={styles.disc} />
        <div ref={figure} className={styles.fig} style={tilt}>
          {/* eslint-disable @next/next/no-img-element */}
          <img
            data-pose="standing"
            className={styles['em-pe']}
            src={`${ART}/bracos.webp`}
            width={1100}
            height={886}
            loading="lazy"
            alt={t('flowPicture')}
          />
          <img
            data-pose="scared"
            className={styles.susto}
            src={`${ART}/susto.webp`}
            width={449}
            height={438}
            loading="lazy"
            alt=""
          />
          <img
            data-pose="fallen"
            className={styles.caido}
            src={`${ART}/caido.webp`}
            width={1000}
            height={746}
            loading="lazy"
            alt=""
          />
          <div className={styles.dizzy} aria-hidden>
            {[0, 1, 2].map((coin) => (
              <img key={coin} src={`${ART}/moeda.webp`} loading="lazy" alt="" />
            ))}
          </div>
          {/* eslint-enable @next/next/no-img-element */}
        </div>
        <div ref={hold} className={styles.hold} style={tilt}>
          {pile(true)}
          {pile(false)}
        </div>
      </div>
      <div className={cn(styles.sum, styles.out)}>
        <p>{t('flowOut')}</p>
        <strong className={styles.num}>
          <Amount value={expense} />
        </strong>
      </div>
      <div className={styles.bar}>
        <div className={styles.left}>
          <span>{t(income >= expense ? 'flowLeft' : 'flowShort')}</span>
          <strong className={styles.num}>
            <Amount value={Math.abs(income - expense)} />
          </strong>
          <p className={styles.tip} aria-live="polite">
            {t(down ? 'flowFell' : 'flowTip')}
          </p>
        </div>
        <div
          className={styles.chips}
          role="group"
          aria-label={t('flowEntries')}
        >
          {ENTRIES.map(({ key }, id) => (
            <button
              key={key}
              ref={(button) => {
                chips.current[id] = button
              }}
              type="button"
              aria-pressed={placed.includes(id)}
              onClick={() => press(id)}
              className={cn(styles.chip, id === JOKER && styles.joker)}
            >
              <i />
              {t(key)}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
