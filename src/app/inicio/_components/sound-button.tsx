'use client'

import { useRef } from 'react'
import { Volume2, VolumeX } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { useSound } from './sounds'

/**
 * Liga e desliga os efeitos da página. Com `invite`, convida a ligar enquanto
 * o navegador ainda espera o primeiro toque.
 */
export function SoundButton({
  invite,
  text,
  className,
}: {
  invite?: boolean
  /** Mostra o nome ao lado do ícone. */
  text?: boolean
  className?: string
}) {
  const t = useTranslations('Landing')
  const { state, toggle, enable } = useSound()
  /** O próprio toque já libera o som: vale o estado de antes dele. */
  const before = useRef<typeof state | null>(null)
  const remember = () => {
    before.current = state
  }
  const waiting = invite && state === 'waiting'
  const silent = state === 'off' || waiting
  const label = t(silent ? 'soundOn' : 'soundOff')
  const Icon = silent ? VolumeX : Volume2
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onPointerDown={remember}
      onKeyDown={remember}
      onClick={() => {
        const was = before.current ?? state
        before.current = null
        if (invite && was === 'waiting') enable()
        else toggle()
      }}
      className={className}
    >
      <Icon aria-hidden className="size-5 shrink-0" />
      {(text || (invite && silent)) && <span>{label}</span>}
    </button>
  )
}
