'use client'

import { useEffect, useRef, useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'

import { cn } from '@/lib/utils'

import { cartoon } from './cartoon-font'
import { SoundButton } from './sound-button'

const BILLS = [
  ['billCard', 312.9],
  ['billOverdraft', 540],
  ['billLate', 189],
  ['billSubscription', 59.9],
] as const

const floating =
  'pointer-events-none absolute left-0 top-0 select-none opacity-0 will-change-transform'

/**
 * O Monny engole a vida financeira ruim conforme a página rola. Sem WebGL2, ou
 * para quem pede menos movimento, fica só a cena final, parada.
 */
export function MonnyEats() {
  const t = useTranslations('Landing')
  const locale = useLocale()
  const brl = new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: 'BRL',
  })
  const words = [t('eatWord1'), t('eatWord2'), t('eatWord3')]
  const lettersKey = words.join(' ')
  const section = useRef<HTMLElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const screen = useRef<HTMLDivElement>(null)
  const chomp = useRef<HTMLDivElement>(null)
  const ending = useRef<HTMLHeadingElement>(null)
  const hint = useRef<HTMLParagraphElement>(null)
  const [still, setStill] = useState(false)

  useEffect(() => {
    if (still) return
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setStill(true)
      return
    }
    const control = new AbortController()
    const { signal } = control
    const giveUp = () => {
      if (!signal.aborted) setStill(true)
    }
    const pieces = (kind: string) =>
      Array.from(
        stage.current!.querySelectorAll<HTMLElement>(`[data-piece=${kind}]`),
      )
    // as imagens só são baixadas quando a seção está chegando
    const watcher = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return
        watcher.disconnect()
        import('./monny-bite')
          .then(({ startBite }) =>
            startBite(
              {
                section: section.current!,
                stage: stage.current!,
                screen: screen.current!,
                papers: pieces('paper'),
                crumbs: pieces('crumb'),
                chomp: chomp.current!,
                ending: ending.current!,
                hint: hint.current!,
              },
              {
                words: lettersKey.split(' '),
                font: cartoon.style.fontFamily,
                signal,
                onLost: giveUp,
              },
            ),
          )
          .catch((error) => {
            console.warn('Animação do Monny indisponível', error)
            giveUp()
          })
      },
      { rootMargin: '150% 0px' },
    )
    watcher.observe(section.current!)
    return () => {
      watcher.disconnect()
      control.abort()
    }
  }, [still, lettersKey])

  const title =
    'mx-auto max-w-[13em] text-balance text-center text-[clamp(2rem,min(5vw,6.6svh),4.5rem)] font-black leading-none tracking-tight text-[#1a0b47]'

  if (still) {
    return (
      <section className="overflow-hidden bg-[#f3eeff] px-5 pt-20 sm:pt-28">
        <h2 className={title}>{t('eatTitle')}</h2>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/monny/mordida/body.webp"
          alt=""
          width={1703}
          height={1526}
          loading="lazy"
          className="mx-auto mt-10 w-full max-w-2xl"
        />
      </section>
    )
  }
  return (
    <section
      ref={section}
      className="relative h-[560vh] bg-[#f3eeff] motion-reduce:h-auto"
    >
      <div
        ref={stage}
        className="sticky top-0 h-[100svh] overflow-hidden bg-[#120733]"
      >
        <div ref={screen} aria-hidden className="absolute inset-0" />
        <div aria-hidden>
          {BILLS.map(([key, amount]) => (
            <p
              key={key}
              data-piece="paper"
              className={cn(
                floating,
                'whitespace-nowrap rounded-t-md bg-[#fffdf8] px-5 pb-6 pt-4 text-lg font-semibold leading-tight text-[#1a0b47] [clip-path:polygon(0_0,100%_0,100%_90%,92%_100%,84%_90%,76%_100%,68%_90%,60%_100%,52%_90%,44%_100%,36%_90%,28%_100%,20%_90%,12%_100%,4%_90%,0_96%)]',
              )}
            >
              {t(key)}
              <span className="block text-[1.7rem] font-extrabold tracking-tight text-[#c42b3c]">
                {brl.format(amount)}
              </span>
            </p>
          ))}
          {Array.from(words.join(''), (letter, index) => (
            <span
              key={index}
              data-piece="crumb"
              className={cn(
                floating,
                cartoon.className,
                'text-[clamp(1.6rem,4vw,3.6rem)] uppercase leading-none text-[#ffe14a] [-webkit-text-stroke:.14em_#2a0716] [paint-order:stroke_fill]',
              )}
            >
              {letter}
            </span>
          ))}
          <div
            ref={chomp}
            className={cn(
              floating,
              cartoon.className,
              'whitespace-nowrap text-[clamp(5.6rem,17vw,15.6rem)] leading-none text-[#ff8a2b] [-webkit-text-stroke:.09em_#1a0b47] [paint-order:stroke_fill]',
            )}
          >
            {t('eatChomp')}
          </div>
        </div>
        <h2
          ref={ending}
          className={cn(
            title,
            // logo acima da cabeça do Monny, que ocupa essa altura no fim
            'absolute inset-x-0 bottom-[calc(min(104vw,70svh)+1.25rem)] px-5 opacity-0',
          )}
        >
          {t('eatTitle')}
        </h2>
        <p
          ref={hint}
          aria-hidden
          className="absolute bottom-6 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-white px-5 py-3 font-semibold text-[#1a0b47]"
        >
          {t('eatHint')}
        </p>
        <SoundButton
          invite
          className="absolute right-4 top-[92px] inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-full bg-[#1a0b47] px-3 font-semibold text-white ring-2 ring-white/40 focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-[#ff8a2b] sm:right-6"
        />
      </div>
    </section>
  )
}
