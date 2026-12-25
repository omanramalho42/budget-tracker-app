'use client'

import type { ReactNode } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useTranslations } from 'next-intl'

import { RESERVES, type Answers } from '@/lib/diagnosis'
import { cn } from '@/lib/utils'

import { WorldMonny, type Act } from './world-monny'

/** Medidas da cena; as peças são colocadas nela e acompanham a largura. */
const WIDTH = 400
const HEIGHT = 330
const across = (value: number) => `${(value / WIDTH) * 100}%`
const down = (value: number) => `${(value / HEIGHT) * 100}%`
const letters = (size: number) => ({ fontSize: `${(size / WIDTH) * 100}cqw` })

/** Céu do mundo, da tempestade ao sol. Sem nota ainda, um céu de fim de tarde. */
function sky(health: number | null) {
  if (health === null) return ['#5a2be2', '#c4a6ff']
  if (health < 30) return ['#1f2547', '#5b6390']
  if (health < 55) return ['#46608f', '#a9bddb']
  if (health < 80) return ['#3f8fe0', '#bfe4ff']
  return ['#1c9bf0', '#d6f5ff']
}

function Art({ name, className }: { name: string; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`/monny/ilha/${name}.webp`}
      alt=""
      draggable={false}
      className={cn('block h-full w-auto max-w-none', className)}
    />
  )
}

/** Uma peça da ilha, que brota do chão quando a resposta chega. */
function Piece({
  x,
  y,
  height,
  fromLeft = false,
  children,
}: {
  /** Onde ela toca o chão. */
  x: number
  y: number
  height: number
  /** `x` é a ponta esquerda da peça, e não o meio. */
  fromLeft?: boolean
  children: ReactNode
}) {
  const reduced = useReducedMotion()
  return (
    <div
      className={cn('absolute', !fromLeft && '-translate-x-1/2')}
      style={{
        left: across(x),
        bottom: down(HEIGHT - y),
        height: down(height),
      }}
    >
      <motion.div
        className={cn(
          'relative h-full',
          fromLeft ? 'origin-bottom-left' : 'origin-bottom',
        )}
        initial={reduced ? false : { scale: 0, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: reduced ? 1 : 0, opacity: 0 }}
        transition={
          reduced
            ? { duration: 0 }
            : { type: 'spring', stiffness: 260, damping: 14 }
        }
      >
        {children}
      </motion.div>
    </div>
  )
}

/** Nuvem que passeia devagar de um lado para o outro. */
function Drifting({
  x,
  y,
  height,
  seconds,
}: {
  x: number
  y: number
  height: number
  seconds: number
}) {
  const reduced = useReducedMotion()
  return (
    <motion.div
      className="absolute opacity-80"
      style={{ left: across(x), top: down(y), height: down(height) }}
      animate={reduced ? undefined : { x: ['0%', '28%', '0%'] }}
      transition={{ duration: seconds, repeat: Infinity, ease: 'easeInOut' }}
    >
      <Art name="nuvem" />
    </motion.div>
  )
}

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

/** Como ele se sente com a nota que a pessoa tem. */
const moodOf = (health: number | null) =>
  health === null || (health >= 30 && health < 55)
    ? 'espera'
    : health < 30
      ? 'duvida'
      : 'fim'

/**
 * A ilha do Monny, que as respostas constroem. `health` muda o céu, de 0 a 100.
 * Com `monny`, ele fica vivo; sem, é uma imagem parada, para os cartões.
 */
export function MoneyWorld({
  answers,
  health = null,
  label,
  monny,
  className,
}: {
  answers: Partial<Answers>
  health?: number | null
  label?: string
  /** O que ele faz. `true`: reage só à nota. */
  monny?: Act | true
  className?: string
}) {
  const t = useTranslations('Diagnosis')
  const reduced = useReducedMotion()
  const { goal, income, essentials, extras, leak, debt, reserve, habit } =
    answers
  const [top, bottom] = sky(health)
  const pig = reserve ? 30 + RESERVES.indexOf(reserve) * 9 : 0
  const lit = habit === 'sheet' || habit === 'app'
  const mood = moodOf(health)

  return (
    <div
      role="img"
      aria-label={
        label ?? t(goal === undefined ? 'worldEmpty' : 'worldBuilding')
      }
      className={cn(
        'relative aspect-[400/330] overflow-hidden rounded-[2rem] [container-type:inline-size]',
        className,
      )}
    >
      <div
        className="absolute inset-0 transition-colors duration-700"
        style={{ backgroundColor: top }}
      />
      <div
        className="absolute inset-0 transition-colors duration-700 [mask-image:linear-gradient(transparent,black)]"
        style={{ backgroundColor: bottom }}
      />
      <div aria-hidden className="absolute inset-0">
        <AnimatePresence>
          {health !== null && health >= 55 && (
            <motion.div
              key="sun"
              className="absolute"
              style={{ right: across(18), top: down(14), height: down(82) }}
              initial={reduced ? false : { y: '60%', opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ type: 'spring', stiffness: 70, damping: 12 }}
            >
              <motion.div
                className="h-full"
                animate={reduced ? undefined : { rotate: 360 }}
                transition={{ duration: 40, repeat: Infinity, ease: 'linear' }}
              >
                <Art name="sol" />
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
        <Drifting x={14} y={40} height={34} seconds={19} />
        <Drifting x={300} y={112} height={22} seconds={14} />

        <motion.div
          className="absolute inset-0"
          animate={reduced ? undefined : { y: ['0%', '-2%', '0%'] }}
          transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
        >
          <div
            className="absolute -translate-x-1/2"
            style={{ left: '50%', top: down(150), height: down(178) }}
          >
            <Art name="ilha" />
          </div>
          <AnimatePresence>
            {income !== undefined && (
              <Piece key="income" x={76} y={208} height={104}>
                <Art name="arvore" />
              </Piece>
            )}
            {essentials !== undefined && (
              <Piece key="essentials" x={134} y={196} height={82}>
                <Art name="casa" />
              </Piece>
            )}
            {goal && (
              <Piece key="goal" x={232} y={190} height={112} fromLeft>
                <Art name="bandeira" />
                <span
                  className="absolute left-[58%] top-[23%] -translate-x-1/2 -translate-y-1/2 leading-none"
                  style={letters(20)}
                >
                  {goalSign[goal]}
                </span>
              </Piece>
            )}
            {extras !== undefined && (
              <Piece key="extras" x={278} y={206} height={66}>
                <Art name="loja" />
                {leak && (
                  <motion.span
                    key={leak}
                    initial={reduced ? false : { scale: 0 }}
                    animate={{ scale: 1 }}
                    className="absolute inset-x-0 bottom-[8%] text-center leading-none"
                    style={letters(19)}
                  >
                    {leakSign[leak]}
                  </motion.span>
                )}
              </Piece>
            )}
            {habit && (
              <Piece key="habit" x={334} y={212} height={108}>
                {lit && (
                  <motion.span
                    className="absolute left-1/2 top-[7%] aspect-[2/1] h-[26%] origin-left bg-[#fff3b0] [clip-path:polygon(0_44%,100%_0,100%_100%,0_56%)]"
                    initial={{ opacity: 0.6 }}
                    animate={
                      reduced
                        ? undefined
                        : { rotate: [-10, 12, -10], opacity: [0.6, 0.4, 0.6] }
                    }
                    transition={{
                      duration: 5,
                      repeat: Infinity,
                      ease: 'easeInOut',
                    }}
                  />
                )}
                <Art
                  name="farol"
                  className={cn('relative', !lit && 'brightness-75')}
                />
              </Piece>
            )}
          </AnimatePresence>

          <div
            className="absolute -translate-x-1/2"
            style={{
              left: '50%',
              bottom: down(HEIGHT - 256),
              width: across(196),
              height: down(150),
            }}
          >
            {monny ? (
              <WorldMonny {...(monny === true ? { pose: mood } : monny)} />
            ) : (
              <Art
                name={`monny-${mood}`}
                className="mx-auto w-full object-contain object-bottom"
              />
            )}
          </div>

          <AnimatePresence>
            {reserve && (
              <Piece
                key={`reserve-${reserve}`}
                x={104}
                y={246}
                height={reserve === 'none' ? 14 : pig}
              >
                {reserve === 'none' ? (
                  // sem reserva, só o buraco onde o cofrinho ficaria
                  <span className="block aspect-[3/1] h-full rounded-[50%] border-b-2 border-white/40 bg-[#1a0b47]/60" />
                ) : (
                  <motion.div
                    className="h-full origin-bottom"
                    animate={reduced ? undefined : { rotate: [-3, 3, -3] }}
                    transition={{
                      duration: 1.8,
                      repeat: Infinity,
                      ease: 'easeInOut',
                    }}
                  >
                    <Art name="porco" />
                  </motion.div>
                )}
              </Piece>
            )}
            {leak && (
              <Piece key="leak" x={300} y={262} height={18}>
                <div className="aspect-square h-full">
                  {[0, 1, 2].map((i) => (
                    <motion.img
                      key={i}
                      src="/monny/meta/moeda.webp"
                      alt=""
                      className="absolute inset-0 size-full object-contain"
                      initial={{
                        y: reduced ? `${i * 90}%` : '-60%',
                        opacity: reduced ? 1 : 0,
                      }}
                      animate={
                        reduced
                          ? undefined
                          : {
                              y: ['-60%', '340%'],
                              opacity: [0, 1, 1, 0],
                              rotate: [0, 200],
                            }
                      }
                      transition={{
                        duration: 2.4,
                        delay: i * 0.8,
                        repeat: Infinity,
                        ease: 'easeIn',
                      }}
                    />
                  ))}
                </div>
              </Piece>
            )}
          </AnimatePresence>
        </motion.div>

        <AnimatePresence>
          {debt && debt !== 'none' && (
            <motion.div
              key={debt}
              className="absolute"
              style={{ left: across(118), top: down(14), height: down(66) }}
              initial={reduced ? false : { x: '140%', opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ type: 'spring', stiffness: 60, damping: 13 }}
            >
              {debt === 'late' && (
                <motion.div
                  className="absolute left-[52%] top-[78%] h-[92%]"
                  animate={
                    reduced
                      ? undefined
                      : { opacity: [1, 1, 0.1, 1, 0.1, 0.1, 1] }
                  }
                  transition={{ duration: 3.5, repeat: Infinity }}
                >
                  <Art name="raio" />
                </motion.div>
              )}
              <Art
                name={debt === 'card' ? 'nuvem' : 'tempestade'}
                className="relative"
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}
