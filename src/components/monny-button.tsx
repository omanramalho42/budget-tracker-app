'use client'

import { useTranslations } from 'next-intl'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

import { MonnyFace } from './monny'
import { CHAT_PATH, useCall } from './monny-call/voice-call-provider'

/**
 * Atalho flutuante para a conversa com o Monny, em todas as telas menos nela.
 * Durante uma chamada, quem leva até ele é a cápsula do topo.
 */
export function MonnyButton() {
  const t = useTranslations('Navbar')
  const { calling } = useCall()
  if (usePathname() === CHAT_PATH || calling) return null
  return (
    <Link
      href={CHAT_PATH}
      aria-label={t('talkToMonny')}
      title={t('talkToMonny')}
      className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-4 z-30 rounded-full border border-border bg-card p-1 shadow-lg shadow-black/25 transition-transform hover:scale-105 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:scale-95 motion-reduce:transform-none sm:bottom-6 sm:right-6"
    >
      <MonnyFace className="size-14" />
    </Link>
  )
}
