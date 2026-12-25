'use client'

import { useTranslations } from 'next-intl'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'

import { MonnyFace } from './monny'
import { CHAT_PATH, useCall } from './monny-call/voice-call-provider'
import { cn } from '@/lib/utils'

/** Rolagem mínima para mudar: um toque trêmulo não faz o botão piscar. */
const SCROLL_STEP = 12

/** true enquanto a pessoa desce a página; subir ou voltar ao topo desfaz. */
function useScrollingDown() {
  const [down, setDown] = useState(false)
  useEffect(() => {
    let last = window.scrollY
    const onScroll = () => {
      // no iPhone, o efeito elástico passa do começo e do fim da página
      const end = document.documentElement.scrollHeight - window.innerHeight
      const now = Math.min(Math.max(window.scrollY, 0), Math.max(end, 0))
      if (now === 0) setDown(false)
      else if (Math.abs(now - last) < SCROLL_STEP) return
      else setDown(now > last)
      last = now
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])
  return down
}

/**
 * Atalho flutuante para a conversa com o Monny, em todas as telas menos nela.
 * Durante uma chamada, quem leva até ele é a cápsula do topo. No celular, sai
 * de cima do conteúdo enquanto a pessoa desce a página.
 */
export function MonnyButton() {
  const t = useTranslations('Navbar')
  const { calling } = useCall()
  const hidden = useScrollingDown()
  if (usePathname() === CHAT_PATH || calling) return null
  return (
    <Link
      href={CHAT_PATH}
      aria-label={t('talkToMonny')}
      title={t('talkToMonny')}
      className={cn(
        'fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-4 z-30 rounded-full border border-border bg-card p-1 shadow-lg shadow-black/25 transition hover:scale-105 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:scale-95 motion-reduce:transform-none sm:bottom-6 sm:right-6',
        hidden &&
          'max-sm:pointer-events-none max-sm:translate-y-6 max-sm:opacity-0 max-sm:focus-visible:pointer-events-auto max-sm:focus-visible:translate-y-0 max-sm:focus-visible:opacity-100',
      )}
    >
      <MonnyFace className="size-14" />
    </Link>
  )
}
