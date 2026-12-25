'use client'

import { useTranslations } from 'next-intl'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'

import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'

import { CHAT_PATH, useCall } from './monny-call/voice-call-provider'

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

function ShortcutFace({ className }: { className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/monny/atalho.webp"
      alt=""
      width={256}
      height={256}
      className={cn('shrink-0 object-contain', className)}
    />
  )
}

/**
 * Atalho flutuante para a conversa com o Monny, em todas as telas menos nela.
 * Durante uma chamada, quem leva até ele é a cápsula do topo. O balão abre com
 * o mouse ou o foco do teclado; no toque, o atalho vai direto para a conversa.
 * No celular, sai de cima do conteúdo enquanto a pessoa desce a página.
 */
export function MonnyButton() {
  const t = useTranslations('Navbar')
  const { calling } = useCall()
  const hidden = useScrollingDown()
  if (usePathname() === CHAT_PATH || calling) return null
  return (
    <Tooltip delayDuration={100} disableHoverableContent>
      <TooltipTrigger asChild>
        <Link
          href={CHAT_PATH}
          aria-label={t('talkToMonny')}
          className={cn(
            'group fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-4 z-30 grid size-14 place-items-center rounded-full border border-violet-500/70 bg-gradient-to-b from-violet-800 to-violet-950 shadow-[0_0_18px_rgb(124_58_237/0.45)] transition duration-200 hover:scale-105 hover:border-violet-400 hover:shadow-[0_0_30px_rgb(139_92_246/0.75)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:scale-95 motion-reduce:transform-none sm:bottom-6 sm:right-6 sm:size-16',
            hidden &&
              'max-sm:pointer-events-none max-sm:translate-y-6 max-sm:opacity-0 max-sm:focus-visible:pointer-events-auto max-sm:focus-visible:translate-y-0 max-sm:focus-visible:opacity-100',
          )}
        >
          <ShortcutFace className="size-[82%] transition-transform duration-200 group-hover:-rotate-6 group-hover:scale-110 motion-reduce:transform-none" />
        </Link>
      </TooltipTrigger>
      <TooltipContent
        side="left"
        sideOffset={14}
        className="flex items-center gap-3 overflow-visible rounded-xl border border-border bg-popover py-2.5 pl-3 pr-4 text-popover-foreground shadow-xl shadow-black/25 motion-reduce:animate-none"
      >
        <ShortcutFace className="size-9" />
        <span className="grid">
          <span className="text-sm font-semibold">{t('monnyName')}</span>
          <span className="text-xs text-muted-foreground">
            {t('monnyReady')}
          </span>
        </span>
        <span
          aria-hidden
          className="absolute -right-[5px] top-1/2 size-2.5 -translate-y-1/2 rotate-45 border-r border-t border-border bg-popover"
        />
      </TooltipContent>
    </Tooltip>
  )
}
