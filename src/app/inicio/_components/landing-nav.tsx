'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  useScroll,
} from 'framer-motion'
import { Menu, X } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { Logo } from '@/components/logo'
import { TransitionLink } from '@/components/screen-transition'
import { cn } from '@/lib/utils'

import { SoundButton } from './sound-button'

const SECTIONS = [
  { id: 'recursos', label: 'navFeatures' },
  { id: 'monny', label: 'navMonny' },
  { id: 'precos', label: 'navPrices' },
  { id: 'duvidas', label: 'navQuestions' },
  { id: 'lista', label: 'navList' },
] as const

const focus =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-white'
const primary = cn(
  focus,
  'inline-flex min-h-11 items-center justify-center whitespace-nowrap rounded-xl bg-white px-4 font-bold text-[#1a0b47] transition-colors hover:bg-violet-100 focus-visible:outline-offset-2',
)

/** Seção que está no meio da tela, ou nada fora das que estão no menu. */
function useCurrentSection() {
  const [current, setCurrent] = useState<string | null>(null)
  useEffect(() => {
    const visible = new Set<string>()
    const watcher = new IntersectionObserver(
      (entries) => {
        for (const { target, isIntersecting } of entries)
          if (isIntersecting) visible.add(target.id)
          else visible.delete(target.id)
        setCurrent(SECTIONS.find(({ id }) => visible.has(id))?.id ?? null)
      },
      { rootMargin: '-45% 0px -54% 0px' },
    )
    for (const { id } of SECTIONS) {
      const section = document.getElementById(id)
      if (section) watcher.observe(section)
    }
    return () => watcher.disconnect()
  }, [])
  return current
}

export function LandingNav({
  signedIn,
  destination,
}: {
  signedIn: boolean
  /** Página do app que a pessoa tentou abrir sem entrar na conta. */
  destination: string
}) {
  const t = useTranslations('Landing')
  const reduced = useReducedMotion()
  const { scrollYProgress } = useScroll()
  const current = useCurrentSection()
  const [open, setOpen] = useState(false)
  const header = useRef<HTMLElement>(null)
  const toggle = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setOpen(false)
      toggle.current?.focus()
    }
    const onPress = (event: PointerEvent) => {
      if (!header.current?.contains(event.target as Node)) setOpen(false)
    }
    addEventListener('keydown', onKey)
    addEventListener('pointerdown', onPress)
    return () => {
      removeEventListener('keydown', onKey)
      removeEventListener('pointerdown', onPress)
    }
  }, [open])

  return (
    <header ref={header} className="fixed inset-x-0 top-0 z-40 px-3 pt-3">
      <nav
        aria-label={t('navigation')}
        className="mx-auto max-w-6xl overflow-hidden rounded-2xl border border-white/15 bg-[#1a0b47] shadow-[0_12px_32px_-16px_#000]"
      >
        <div className="flex min-h-14 items-center justify-between gap-2 py-1 pl-2 pr-1.5 lg:grid lg:grid-cols-[1fr_auto_1fr]">
          {/* no celular, só o símbolo: sobra espaço para os botões */}
          <div className="justify-self-start [&_span]:hidden sm:[&_span]:inline">
            <Logo />
          </div>
          <ul className="hidden items-center text-sm lg:flex">
            {SECTIONS.map(({ id, label }) => (
              <li key={id}>
                <a
                  href={`#${id}`}
                  aria-current={current === id ? 'location' : undefined}
                  className={cn(
                    focus,
                    'relative inline-flex min-h-11 items-center rounded-xl px-4 font-semibold text-violet-100 transition-colors hover:text-white',
                    current === id && 'text-white',
                  )}
                >
                  {current === id && (
                    <motion.span
                      layoutId={reduced ? undefined : 'landing-nav-current'}
                      transition={{
                        type: 'spring',
                        stiffness: 380,
                        damping: 32,
                      }}
                      className="absolute inset-x-0 inset-y-1 rounded-xl bg-white/15"
                    />
                  )}
                  <span className="relative">{t(label)}</span>
                </a>
              </li>
            ))}
          </ul>
          <div className="flex items-center gap-1 justify-self-end text-sm">
            <SoundButton
              className={cn(
                focus,
                'hidden size-11 place-items-center rounded-xl hover:bg-white/10 lg:grid',
              )}
            />
            {signedIn ? (
              <Link href="/" className={primary}>
                {t('openApp')}
              </Link>
            ) : (
              <>
                <TransitionLink
                  href={
                    destination === '/'
                      ? '/sign-in'
                      : `/sign-in?redirect_url=${encodeURIComponent(destination)}`
                  }
                  opening="signIn"
                  className={cn(
                    focus,
                    'inline-flex min-h-11 items-center rounded-xl px-3 font-semibold hover:bg-white/10 sm:px-4',
                  )}
                >
                  {t('signIn')}
                </TransitionLink>
                <TransitionLink
                  href="/sign-up"
                  opening="signUp"
                  className={primary}
                >
                  {t('signUp')}
                </TransitionLink>
              </>
            )}
            <button
              ref={toggle}
              type="button"
              aria-expanded={open}
              aria-controls="landing-menu"
              aria-label={t(open ? 'closeMenu' : 'openMenu')}
              onClick={() => setOpen(!open)}
              className={cn(
                focus,
                'grid size-11 place-items-center rounded-xl hover:bg-white/10 lg:hidden',
              )}
            >
              {open ? <X aria-hidden /> : <Menu aria-hidden />}
            </button>
          </div>
        </div>
        <AnimatePresence initial={false}>
          {open && (
            <motion.ul
              id="landing-menu"
              initial={reduced ? false : { height: 0 }}
              animate={{ height: 'auto' }}
              exit={reduced ? undefined : { height: 0 }}
              transition={{ duration: 0.24, ease: [0.2, 0.8, 0.3, 1] }}
              className="overflow-hidden border-t border-white/15 lg:hidden"
            >
              {SECTIONS.map(({ id, label }) => (
                <li key={id} className="px-2 first:pt-2 last:pb-2">
                  <a
                    href={`#${id}`}
                    aria-current={current === id ? 'location' : undefined}
                    onClick={() => setOpen(false)}
                    className={cn(
                      focus,
                      'flex min-h-12 items-center rounded-xl px-3 text-lg font-semibold hover:bg-white/10 focus-visible:-outline-offset-2',
                      current === id && 'bg-white/15',
                    )}
                  >
                    {t(label)}
                  </a>
                </li>
              ))}
              <li className="px-2 last:pb-2">
                <SoundButton
                  text
                  className={cn(
                    focus,
                    'flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-lg font-semibold hover:bg-white/10 focus-visible:-outline-offset-2',
                  )}
                />
              </li>
            </motion.ul>
          )}
        </AnimatePresence>
        <motion.div
          aria-hidden
          style={{ scaleX: scrollYProgress }}
          className={cn(
            'h-[3px] origin-left bg-[#ff8a2b] transition-opacity',
            // no celular a linha encosta na conversa com o Monny
            current === 'monny' && 'max-lg:opacity-0',
          )}
        />
      </nav>
    </header>
  )
}
