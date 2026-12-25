import { useTranslations } from 'next-intl'

import { refundDays } from '@/lib/plan-catalog'
import { cn } from '@/lib/utils'

const SEALS = ['pagamento', 'reembolso', 'cancelar'] as const

/** Garantias que o app cumpre de verdade, cada uma com o seu selo. */
export function TrustSeals({ className }: { className?: string }) {
  const t = useTranslations('QuizOffer')
  return (
    <ul
      aria-label={t('sealsLabel')}
      className={cn('mx-auto grid max-w-2xl grid-cols-3 gap-3', className)}
    >
      {SEALS.map((seal) => (
        <li key={seal} className="flex flex-col items-center text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`/monny/selos/${seal}.webp`}
            alt=""
            width={189}
            height={240}
            loading="lazy"
            className="h-20 w-auto sm:h-24"
          />
          <b className="mt-2 text-sm leading-tight sm:text-base">
            {t(`${seal}Title`, { days: refundDays })}
          </b>
          <span className="mt-1 text-xs leading-snug sm:text-sm">
            {t(`${seal}Text`)}
          </span>
        </li>
      ))}
    </ul>
  )
}
