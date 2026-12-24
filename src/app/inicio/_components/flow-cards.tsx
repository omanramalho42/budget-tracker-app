'use client'

import { useEffect, useRef, useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'

import { cn } from '@/lib/utils'

import { Amount, play, SPRING, useBrl, useOnceVisible } from './flow-motion'
import styles from './money-flow.module.css'

const BILL = [
  ['billFridge', 'billInstallment', 575.45],
  ['billRestaurant', 'billPurchase', 189.9],
  ['billPharmacy', 'billPurchase', 62.15],
  ['billStreaming', 'billRecurring', 39.9],
] as const

/** Itens lidos de uma fatura, que a pessoa escolhe importar. */
export function BillItems() {
  const t = useTranslations('Landing')
  const brl = useBrl()
  const [picked, setPicked] = useState(BILL.map(() => true))
  const count = picked.filter(Boolean).length
  const total = BILL.reduce(
    (sum, [, , value], i) => sum + (picked[i] ? value : 0),
    0,
  )
  return (
    <div>
      {BILL.map(([name, kind, value], i) => (
        <button
          key={name}
          type="button"
          aria-pressed={picked[i]}
          onClick={() =>
            setPicked((items) => items.map((on, j) => (j === i ? !on : on)))
          }
          className={styles.row}
        >
          <span className={styles.tick}>
            <svg
              viewBox="0 0 16 16"
              fill="none"
              stroke="#fff"
              strokeWidth="2.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden
            >
              <path d="m3 8.5 3.2 3.2L13 5" />
            </svg>
          </span>
          <span>
            <b>{t(name)}</b>
            <small>{t(kind)}</small>
          </span>
          <b className={styles.num}>{brl.format(value)}</b>
        </button>
      ))}
      <p className={styles.tot}>
        <span>{t('billImport', { count })}</span>
        <span className={styles.num}>
          <Amount value={total} />
        </span>
      </p>
    </div>
  )
}

const WAVE = [
  8, 14, 22, 12, 26, 18, 9, 20, 28, 15, 10, 23, 17, 25, 12, 19, 8, 14, 21, 11,
]
const MESSAGES = [
  ['sendText', 'sentLunch', 'sentLunchKind', -25],
  ['sendAudio', 'sentFreelance', 'sentFreelanceKind', 1200],
  ['sendPhoto', 'sampleStore', 'sentStoreKind', -92.99],
] as const

/** O mesmo gasto por texto, áudio ou foto. */
export function SendTabs() {
  const t = useTranslations('Landing')
  const brl = useBrl()
  const talk = useRef<HTMLDivElement>(null)
  const [tab, setTab] = useState(0)
  const [, name, kind, value] = MESSAGES[tab]

  const enter = () => {
    const [message, entry] = Array.from(talk.current?.children ?? [])
    play(
      message,
      [
        { transform: 'translateX(50px) scale(.8)', opacity: 0 },
        { transform: 'none', opacity: 1 },
      ],
      { duration: 350, easing: SPRING },
    )
    play(
      entry,
      [
        { transform: 'translateY(30px) scale(.85)', opacity: 0 },
        { transform: 'none', opacity: 1 },
      ],
      { duration: 420, delay: 480, fill: 'backwards', easing: SPRING },
    )
  }
  const first = useRef(true)
  useEffect(() => {
    if (!first.current) enter()
    first.current = false
  }, [tab])
  useOnceVisible(talk, enter)

  return (
    <div className={styles.demo}>
      <div className={styles.tabs} role="group" aria-label={t('sendHow')}>
        {MESSAGES.map(([label], i) => (
          <button
            key={label}
            type="button"
            aria-pressed={i === tab}
            onClick={() => setTab(i)}
          >
            {t(label)}
          </button>
        ))}
      </div>
      <div ref={talk} className={styles.talk} aria-live="polite">
        <div className={styles.me}>
          {tab === 0 && t('sentMessage')}
          {tab === 1 && (
            <div className={styles.wave} role="img" aria-label={t('sentAudio')}>
              {WAVE.map((height, i) => (
                <i key={i} style={{ height }} />
              ))}
              <span className="ml-2">0:06</span>
            </div>
          )}
          {tab === 2 && (
            <div
              className={styles.photo}
              role="img"
              aria-label={t('sentPicture')}
            >
              {[0, 1, 2, 3, 4].map((line) => (
                <i key={line} />
              ))}
            </div>
          )}
        </div>
        <div className={styles.entry}>
          <span>
            {t(name)}
            <small>{t(kind)}</small>
          </span>
          <span className={styles.num}>
            {value > 0 ? '+' : '−'}
            {brl.format(Math.abs(value))}
          </span>
        </div>
      </div>
    </div>
  )
}

/** Mês (de 0 a 11), receitas e despesas. */
const MONTHS = [
  [6, 3200, 2890],
  [7, 3650, 3120],
  [8, 3200, 3410],
  [9, 3900, 2740],
  [10, 3200, 2585],
  [11, 4400, 2310.39],
] as const
const TALLEST = 4400

export function MonthsChart() {
  const t = useTranslations('Landing')
  const locale = useLocale()
  const brl = useBrl(0)
  const chart = useRef<HTMLDivElement>(null)
  const [month, setMonth] = useState(MONTHS.length - 1)
  const [, income, expense] = MONTHS[month]
  const label = new Intl.DateTimeFormat(locale, {
    month: 'short',
    timeZone: 'UTC',
  })
  useOnceVisible(chart, () =>
    chart.current?.querySelectorAll('[data-bar]').forEach((bar, i) =>
      play(bar, [{ transform: 'scaleY(0)' }, { transform: 'none' }], {
        duration: 600,
        delay: i * 45,
        fill: 'backwards',
        easing: SPRING,
      }),
    ),
  )
  const rows = [
    [t('monthIncome'), income, 'var(--mint)'],
    [t('monthExpense'), expense, 'var(--orange)'],
    [
      t(income >= expense ? 'monthLeft' : 'monthShort'),
      Math.abs(income - expense),
      undefined,
    ],
  ] as const
  return (
    <div>
      <div className={styles.read} aria-live="polite">
        {rows.map(([name, value, color]) => (
          <span key={name} style={{ '--k': color } as React.CSSProperties}>
            {name}
            <b className={styles.num}>{brl.format(value)}</b>
          </span>
        ))}
      </div>
      <div
        ref={chart}
        className={styles.months}
        role="group"
        aria-label={t('monthPick')}
      >
        {MONTHS.map(([index, up, spent], i) => (
          <button
            key={index}
            type="button"
            aria-pressed={i === month}
            onClick={() => setMonth(i)}
          >
            <span className={styles.cols}>
              <i
                data-bar
                className={styles.i}
                style={{ height: `${(up / TALLEST) * 100}%` }}
              />
              <i
                data-bar
                className={styles.o}
                style={{ height: `${(spent / TALLEST) * 100}%` }}
              />
            </span>
            <span className="capitalize">
              {label
                .format(new Date(Date.UTC(2026, index, 1)))
                .replace('.', '')}
            </span>
          </button>
        ))}
      </div>
    </div>
  )
}

/** O Monny espia por cima dos avisos. */
export function Reminders() {
  const t = useTranslations('Landing')
  const brl = useBrl()
  const round = useBrl(0)
  const box = useRef<HTMLDivElement>(null)
  useOnceVisible(
    box,
    () => {
      const [monny, ...notes] = Array.from(box.current!.children)
      play(monny, [{ transform: 'translateY(70%)' }, { transform: 'none' }], {
        duration: 700,
        delay: 150,
        fill: 'backwards',
        easing: 'cubic-bezier(.3,1.35,.5,1)',
      })
      notes.forEach((note, i) =>
        play(
          note,
          [
            { transform: 'translateY(30px)', opacity: 0 },
            { transform: 'none', opacity: 1 },
          ],
          { duration: 420, delay: i * 260, fill: 'backwards', easing: SPRING },
        ),
      )
    },
    0.4,
  )
  return (
    <div ref={box} className={cn(styles.demo, styles.peek)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/monny/equilibrio/espiando.webp"
        width={800}
        height={647}
        loading="lazy"
        alt=""
      />
      <div className={styles.note}>
        <b>{t('noteBill')}</b>
        <small>{t('noteBillText', { amount: brl.format(867.4) })}</small>
      </div>
      <div className={styles.note}>
        <b>{t('noteLimit')}</b>
        <small>
          {t('noteLimitText', {
            spent: round.format(640),
            limit: round.format(800),
          })}
        </small>
      </div>
    </div>
  )
}
