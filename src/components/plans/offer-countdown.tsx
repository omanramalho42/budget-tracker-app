'use client'

import { useEffect, useState } from 'react'
import { Timer } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { offerPercent } from '@/lib/plan-catalog'
import { cn } from '@/lib/utils'

/**
 * Segundos que faltam para a oferta acabar, ou 0 sem oferta. Só conta no
 * navegador: antes disso devolve nulo, porque o servidor não sabe a hora daqui.
 */
export function useOfferTime(end: number | null) {
  const [now, setNow] = useState<number | null>(null)
  useEffect(() => {
    if (!end) return
    const tick = () => setNow(Date.now())
    tick()
    const timer = setInterval(tick, 1000)
    return () => clearInterval(timer)
  }, [end])
  if (!end) return 0
  return now === null ? null : Math.max(0, Math.ceil((end - now) / 1000))
}

/** Faixa do preço por tempo limitado. Some quando o tempo acaba. */
export function OfferCountdown({
  left,
  className,
}: {
  /** O que `useOfferTime` devolveu. */
  left: number | null
  className?: string
}) {
  const t = useTranslations('QuizOffer')
  if (left === 0) return null
  const parts =
    left === null
      ? ['--', '--', '--']
      : [left / 3600, (left / 60) % 60, left % 60].map((value) =>
          String(Math.floor(value)).padStart(2, '0'),
        )
  return (
    <div
      className={cn(
        'flex flex-wrap items-center justify-between gap-x-5 gap-y-3 rounded-2xl bg-[#1a0b47] p-4 text-white',
        className,
      )}
    >
      <div className="min-w-0 flex-1 basis-52">
        <p className="text-lg font-extrabold leading-tight text-[#ffb067]">
          {t('slogan', { percent: offerPercent })}
        </p>
        <p className="mt-1 text-sm">{t('terms')}</p>
      </div>
      <p role="timer" className="flex items-center gap-2">
        <Timer aria-hidden className="size-6 text-[#6ff0d0]" />
        <span className="sr-only">{t('left')} </span>
        <span className="text-3xl font-black tabular-nums tracking-tight">
          {parts.join(':')}
        </span>
      </p>
    </div>
  )
}
