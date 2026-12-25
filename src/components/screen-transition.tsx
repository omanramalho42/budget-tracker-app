'use client'

import { useEffect, type ComponentProps } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { usePathname } from 'next/navigation'
import { useTranslations } from 'next-intl'

import {
  coverScreen,
  plainClick,
  uncoverScreen,
} from '@/components/cover-screen'

/** Link que cobre a tela com o Monny enquanto a página abre. */
export function TransitionLink({
  href,
  opening,
  ...props
}: Omit<ComponentProps<typeof Link>, 'href' | 'onClick'> & {
  href: string
  opening: 'signIn' | 'signUp'
}) {
  const t = useTranslations('ScreenTransition')
  const router = useRouter()
  return (
    <Link
      {...props}
      href={href}
      onClick={async (event) => {
        if (!plainClick(event)) return
        event.preventDefault()
        const box = event.currentTarget.getBoundingClientRect()
        await coverScreen({
          // pelo teclado não há posição do clique
          x: event.clientX || box.left + box.width / 2,
          y: event.clientY || box.top + box.height / 2,
          label: t(opening),
        })
        router.push(href)
      }}
    />
  )
}

/** Fica na página de destino e a revela quando ela está pronta para uso. */
export function ScreenReveal({ ready }: { ready: boolean }) {
  useEffect(() => {
    // se algo demorar demais, a pessoa vê a página como ela está
    const timer = setTimeout(uncoverScreen, ready ? 0 : 5000)
    return () => clearTimeout(timer)
  }, [ready])
  return null
}

/** Libera a transição após qualquer mudança de rota no aplicativo. */
export function RouteReveal() {
  const pathname = usePathname()
  useEffect(() => { void uncoverScreen() }, [pathname])
  return null
}
