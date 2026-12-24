'use client'

import { useEffect, useRef, type MouseEvent, type ReactNode } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'

import { coverScreen, plainClick } from '@/components/cover-screen'
import { cn } from '@/lib/utils'

import type { MoneyShow } from './money-burst'

/** Vira uma nota, explode em dinheiro e só então abre o endereço. */
export function MoneyButton({
  href,
  skin,
  className,
  onBurst,
  children,
}: {
  href: string
  /** Cor do botão, que é a parte que muda de forma. */
  skin: string
  className?: string
  onBurst?: () => void
  children: ReactNode
}) {
  const t = useTranslations('ScreenTransition')
  const router = useRouter()
  const button = useRef<HTMLAnchorElement>(null)
  const show = useRef<MoneyShow | null>(null)
  const busy = useRef(false)

  useEffect(() => {
    let gone = false
    const load = () =>
      import('./money-burst')
        .then(({ createMoneyShow }) => {
          if (!gone) show.current = createMoneyShow(button.current!)
        })
        // sem a animação, o botão continua sendo um link
        .catch((error) => console.warn('Animação do botão indisponível', error))
    // depois do que a página precisa para abrir
    const timer = setTimeout(load, 1200)
    return () => {
      gone = true
      clearTimeout(timer)
      show.current?.reset()
    }
  }, [])

  async function open(event: MouseEvent<HTMLAnchorElement>) {
    if (!plainClick(event)) return
    event.preventDefault()
    if (busy.current) return
    busy.current = true
    const { clientX, clientY } = event
    const box = button.current!.getBoundingClientRect()
    await show.current?.play({ x: clientX, y: clientY }, onBurst)
    await coverScreen({
      x: box.left + box.width / 2,
      y: box.top + box.height / 2,
      label: t('signUp'),
    })
    router.push(href)
  }

  return (
    <Link
      ref={button}
      href={href}
      onClick={open}
      className={cn(
        'relative inline-flex touch-manipulation items-center justify-center rounded-2xl will-change-transform',
        className,
      )}
    >
      <span
        data-skin
        className={cn('absolute inset-0 overflow-hidden rounded-2xl', skin)}
      />
      <span data-label className="relative">
        {children}
      </span>
    </Link>
  )
}
