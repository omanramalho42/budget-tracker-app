'use client'

import type { ReactNode } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useTranslations } from 'next-intl'

import { RESERVES, type Answers } from '@/lib/diagnosis'
import { cn } from '@/lib/utils'

/** Céu do mundo, da tempestade ao sol. Sem nota ainda, um céu de fim de tarde. */
function sky(health: number | null) {
  if (health === null) return ['#5a2be2', '#c4a6ff']
  if (health < 30) return ['#1f2547', '#5b6390']
  if (health < 55) return ['#46608f', '#a9bddb']
  if (health < 80) return ['#3f8fe0', '#bfe4ff']
  return ['#1c9bf0', '#d6f5ff']
}

/** Uma peça da ilha, que brota do chão quando a resposta chega. */
function Piece({
  x,
  y,
  children,
}: {
  x: number
  y: number
  children: ReactNode
}) {
  const reduced = useReducedMotion()
  return (
    <g transform={`translate(${x} ${y})`}>
      <motion.g
        initial={reduced ? false : { scale: 0, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: reduced ? 1 : 0, opacity: 0 }}
        transition={
          reduced
            ? { duration: 0 }
            : { type: 'spring', stiffness: 260, damping: 15 }
        }
        // o ponto (0, 0) de cada peça é onde ela toca o chão
        style={{ originX: '0px', originY: '0px', transformBox: 'view-box' }}
      >
        {children}
      </motion.g>
    </g>
  )
}

const Coin = ({ x, y, r = 7 }: { x: number; y: number; r?: number }) => (
  <g>
    <circle cx={x} cy={y} r={r} fill="#f59e0b" />
    <circle cx={x - r * 0.12} cy={y - r * 0.12} r={r * 0.74} fill="#ffd84d" />
  </g>
)

const Cloud = ({
  x,
  y,
  size = 1,
  fill = '#fff',
  opacity,
}: {
  x: number
  y: number
  size?: number
  fill?: string
  opacity?: number
}) => (
  <g
    transform={`translate(${x} ${y}) scale(${size})`}
    fill={fill}
    opacity={opacity}
  >
    <circle cx="-24" cy="2" r="15" />
    <circle cx="0" cy="-8" r="22" />
    <circle cx="24" cy="0" r="17" />
    <rect x="-39" y="0" width="80" height="17" rx="8.5" />
  </g>
)

const goalSign = {
  reserve: '🛟',
  debt: '✂️',
  trip: '✈️',
  home: '🏡',
  control: '🔎',
} as const
const leakSign = {
  food: '🍔',
  shopping: '🛍️',
  subscriptions: '📺',
  outings: '🎉',
  rides: '🚗',
} as const

/** A ilha que as respostas constroem. `health` muda o céu, de 0 a 100. */
export function MoneyWorld({
  answers,
  health = null,
  label,
  className,
}: {
  answers: Partial<Answers>
  health?: number | null
  label?: string
  className?: string
}) {
  const t = useTranslations('Diagnosis')
  const reduced = useReducedMotion()
  const { goal, income, essentials, extras, leak, debt, reserve, habit } =
    answers
  const [top, bottom] = sky(health)
  const pig = reserve ? 0.55 + RESERVES.indexOf(reserve) * 0.16 : 0
  const lit = habit === 'sheet' || habit === 'app'
  const empty = goal === undefined

  return (
    <div
      role="img"
      aria-label={label ?? t(empty ? 'worldEmpty' : 'worldBuilding')}
      className={cn('relative overflow-hidden rounded-[2rem]', className)}
    >
      <div
        className="absolute inset-0 transition-colors duration-700"
        style={{ backgroundColor: top }}
      />
      <div
        className="absolute inset-0 transition-colors duration-700 [mask-image:linear-gradient(transparent,black)]"
        style={{ backgroundColor: bottom }}
      />
      <svg
        viewBox="0 0 400 330"
        aria-hidden
        className="relative block size-full"
      >
        {health !== null && health >= 55 && (
          <motion.g
            initial={reduced ? false : { opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <circle cx="338" cy="62" r="42" fill="#ffe27a" opacity=".35" />
            <circle cx="338" cy="62" r="28" fill="#ffd23f" />
          </motion.g>
        )}
        <Cloud x={62} y={64} size={0.8} opacity={0.6} />
        <Cloud x={352} y={128} size={0.5} opacity={0.45} />

        <motion.g
          animate={reduced ? undefined : { y: [0, -6, 0] }}
          transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
        >
          <path
            d="M52 214 Q66 262 128 280 Q168 318 206 318 Q246 314 270 280 Q334 260 348 214Z"
            fill="#4a2a8c"
          />
          <path
            d="M52 214 Q66 262 128 280 Q168 318 206 318 Q186 280 178 232Z"
            fill="#5f3aac"
          />
          <ellipse cx="200" cy="212" rx="152" ry="42" fill="#2f9e5b" />
          <ellipse cx="200" cy="206" rx="152" ry="42" fill="#55cf7f" />
          <ellipse
            cx="180"
            cy="199"
            rx="104"
            ry="23"
            fill="#74e096"
            opacity=".7"
          />

          <AnimatePresence>
            {goal && (
              <Piece key="goal" x={262} y={184}>
                <rect
                  x="-2.5"
                  y="-76"
                  width="5"
                  height="78"
                  rx="2.5"
                  fill="#1a0b47"
                />
                <path d="M2 -76 H48 L38 -58 L48 -40 H2Z" fill="#ff8a2b" />
                <text x="19" y="-51" textAnchor="middle" fontSize="19">
                  {goalSign[goal]}
                </text>
              </Piece>
            )}
            {income !== undefined && (
              <Piece key="income" x={92} y={204}>
                <path d="M-6 0 Q-3 -26 -6 -44 H6 Q3 -26 6 0Z" fill="#8a5a34" />
                <circle cx="-16" cy="-56" r="22" fill="#218a54" />
                <circle cx="17" cy="-58" r="23" fill="#2aa564" />
                <circle cx="0" cy="-76" r="24" fill="#34ba73" />
                <Coin x={-18} y={-54} />
                <Coin x={2} y={-80} />
                <Coin x={20} y={-60} />
                <Coin x={2} y={-52} r={6} />
              </Piece>
            )}
            {essentials !== undefined && (
              <Piece key="essentials" x={160} y={198}>
                <rect
                  x="-27"
                  y="-40"
                  width="54"
                  height="42"
                  rx="4"
                  fill="#fff4e4"
                />
                <path
                  d="M-36 -36 L0 -68 L36 -36Z"
                  fill="#e2476b"
                  stroke="#e2476b"
                  strokeWidth="5"
                  strokeLinejoin="round"
                />
                <rect
                  x="-8"
                  y="-24"
                  width="16"
                  height="26"
                  rx="3"
                  fill="#5a2be2"
                />
                <rect
                  x="-22"
                  y="-29"
                  width="10"
                  height="11"
                  rx="2"
                  fill="#ffd84d"
                />
                <rect
                  x="12"
                  y="-29"
                  width="10"
                  height="11"
                  rx="2"
                  fill="#ffd84d"
                />
              </Piece>
            )}
            {extras !== undefined && (
              <Piece key="extras" x={222} y={216}>
                <rect
                  x="-23"
                  y="-24"
                  width="46"
                  height="26"
                  rx="4"
                  fill="#f3eeff"
                />
                <path d="M-29 -24 L-23 -46 H23 L29 -24Z" fill="#6ff0d0" />
                <path
                  d="M-13 -46 H-2 V-24 H-16Z M11 -46 H23 L29 -24 H14Z"
                  fill="#fff"
                />
                {leak && (
                  <motion.text
                    key={leak}
                    initial={reduced ? false : { scale: 0 }}
                    animate={{ scale: 1 }}
                    x="0"
                    y="-4"
                    textAnchor="middle"
                    fontSize="17"
                  >
                    {leakSign[leak]}
                  </motion.text>
                )}
              </Piece>
            )}
            {leak && (
              <Piece key="leak" x={278} y={238}>
                {[0, 1, 2].map((i) => (
                  <motion.g
                    key={i}
                    initial={{ y: i * 22, opacity: reduced ? 1 : 0 }}
                    animate={
                      reduced
                        ? undefined
                        : { y: [0, 66], opacity: [0, 1, 1, 0] }
                    }
                    transition={{
                      duration: 2.4,
                      delay: i * 0.8,
                      repeat: Infinity,
                      ease: 'easeIn',
                    }}
                  >
                    <Coin x={0} y={0} r={6} />
                  </motion.g>
                ))}
              </Piece>
            )}
            {reserve && (
              <Piece key={`reserve-${reserve}`} x={124} y={232}>
                {reserve === 'none' ? (
                  <>
                    <ellipse cx="0" cy="-3" rx="20" ry="7" fill="#2b8a50" />
                    <ellipse cx="0" cy="-2" rx="14" ry="4.5" fill="#3a2065" />
                  </>
                ) : (
                  <g transform={`scale(${pig})`}>
                    <rect
                      x="-20"
                      y="-11"
                      width="9"
                      height="13"
                      rx="4"
                      fill="#e0709c"
                    />
                    <rect
                      x="11"
                      y="-11"
                      width="9"
                      height="13"
                      rx="4"
                      fill="#e0709c"
                    />
                    <ellipse cx="0" cy="-24" rx="31" ry="22" fill="#ff9dc0" />
                    <path d="M12 -43 L25 -53 L27 -36Z" fill="#e0709c" />
                    <ellipse cx="29" cy="-22" rx="8" ry="9" fill="#ff7fae" />
                    <circle cx="17" cy="-30" r="3" fill="#1a0b47" />
                    <rect
                      x="-9"
                      y="-44"
                      width="16"
                      height="4"
                      rx="2"
                      fill="#a83f6b"
                    />
                    <Coin x={-1} y={-54} r={8} />
                  </g>
                )}
              </Piece>
            )}
            {habit && (
              <Piece key="habit" x={314} y={208}>
                {lit && (
                  <path d="M0 -72 L70 -98 V-48Z" fill="#fff3b0" opacity=".45" />
                )}
                <path d="M-13 0 L-9 -62 H9 L13 0Z" fill="#fff" />
                <path d="M-12 -16 L-10.8 -34 H10.8 L12 -16Z" fill="#e2476b" />
                <rect
                  x="-10"
                  y="-79"
                  width="20"
                  height="17"
                  rx="3"
                  fill={lit ? '#ffe066' : '#6b6390'}
                />
                <path d="M-13 -78 L0 -91 L13 -78Z" fill="#1a0b47" />
              </Piece>
            )}
          </AnimatePresence>
        </motion.g>

        <AnimatePresence>
          {debt && debt !== 'none' && (
            <motion.g
              key={debt}
              initial={reduced ? false : { x: 160, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ type: 'spring', stiffness: 60, damping: 14 }}
            >
              {debt === 'card' ? (
                <Cloud x={196} y={66} size={0.7} fill="#e4e9f7" />
              ) : (
                <>
                  <Cloud x={152} y={70} size={1} fill="#7780a3" />
                  <Cloud
                    x={204}
                    y={58}
                    size={1.2}
                    fill={debt === 'late' ? '#434b70' : '#8f98b8'}
                  />
                </>
              )}
              {debt === 'late' && (
                <motion.path
                  d="M204 76 L190 102 H202 L194 126 L220 94 H207 L216 76Z"
                  fill="#ffd84d"
                  animate={
                    reduced
                      ? undefined
                      : { opacity: [1, 1, 0.15, 1, 0.15, 0.15, 1] }
                  }
                  transition={{ duration: 3.5, repeat: Infinity }}
                />
              )}
            </motion.g>
          )}
        </AnimatePresence>
      </svg>
    </div>
  )
}
