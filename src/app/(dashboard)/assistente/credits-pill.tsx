'use client'

import Link from 'next/link'
import { Sparkles } from 'lucide-react'
import { useFormatter, useTranslations } from 'next-intl'
import { useQuery } from '@tanstack/react-query'

import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { Progress } from '@/components/ui/progress'
import { cn } from '@/lib/utils'

import { GetAssistantCredits } from '../_actions/assistant-chat'

export const creditsKey = ['monny', 'credits'] as const

export const useCredits = () =>
  useQuery({ queryKey: creditsKey, queryFn: () => GetAssistantCredits() })

export function useRenewalDate() {
  const format = useFormatter()
  return (endsAt: string) =>
    format.dateTime(new Date(endsAt), {
      day: 'numeric',
      month: 'long',
      timeZone: 'America/Sao_Paulo',
    })
}

/** Saldo de créditos. Ao tocar, explica o que gasta e quando renova. */
export function CreditsPill({
  short = false,
  className,
}: {
  /** Mostra só o número, para caber no cabeçalho. */
  short?: boolean
  className?: string
}) {
  const t = useTranslations('Monny')
  const renewal = useRenewalDate()
  const { data } = useCredits()
  if (!data) return null
  return (
    <Popover>
      <PopoverTrigger
        aria-label={short ? t('credits', { count: data.remaining }) : undefined}
        className={cn(
          'inline-flex min-h-8 items-center gap-1.5 whitespace-nowrap rounded-full bg-violet-500/15 px-3 text-xs font-semibold text-violet-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-500 dark:text-violet-200',
          data.remaining === 0 &&
            'bg-rose-500/15 text-rose-700 dark:text-rose-300',
          className,
        )}
      >
        <Sparkles aria-hidden className="size-3.5" />
        {short ? data.remaining : t('credits', { count: data.remaining })}
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="w-72 space-y-3 rounded-3xl p-5 text-sm"
      >
        <p className="font-semibold">{t('creditsTitle')}</p>
        <Progress
          aria-hidden
          value={data.limit ? (data.remaining / data.limit) * 100 : 0}
          indicator="bg-violet-500"
          className="h-2 bg-violet-500/15"
        />
        <p>
          {data.endsAt
            ? `${t('creditsLeft', { remaining: data.remaining, limit: data.limit })} ${t(
                data.status === 'trial' ? 'trialEnds' : 'creditsRenew',
                { date: renewal(data.endsAt) },
              )}`
            : t('noPlan')}
        </p>
        <p className="text-muted-foreground">{t('creditsRule')}</p>
        <Link
          href="/planos"
          className="inline-flex min-h-8 items-center font-semibold text-violet-700 underline-offset-4 hover:underline dark:text-violet-300"
        >
          {t('seePlans')}
        </Link>
      </PopoverContent>
    </Popover>
  )
}
