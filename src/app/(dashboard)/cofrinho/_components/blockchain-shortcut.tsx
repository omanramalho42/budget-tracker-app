'use client'

import { ArrowUpRight } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import Image from 'next/image'

import { useQuery } from '@tanstack/react-query'

type Shortcut = {
  visible: boolean
  summary: { investedUsd: number; totalUsd: number } | null
}

/** Atalho para o Blockchain Tracker, em teste. Some se o serviço não existir. */
export function BlockchainShortcut() {
  const t = useTranslations('SavingsPage')
  const locale = useLocale()
  const { data } = useQuery<Shortcut>({
    queryKey: ['blockchain-shortcut'],
    queryFn: async () => {
      const response = await fetch('/api/blockchain-tracker/summary')
      if (!response.ok) throw new Error(`Atalho respondeu ${response.status}`)
      return response.json()
    },
  })
  if (!data?.visible) return null
  const { summary } = data
  const usdt = (value: number) =>
    `${value.toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USDT`

  return (
    // <a>, e não <Link>: a rota leva a outro site, e o convite vale por uma hora
    <a
      href="/api/blockchain-tracker"
      target="_blank"
      rel="noopener"
      className="flex items-center gap-4 rounded-2xl border border-violet-500/30 bg-gradient-to-r from-violet-500/15 to-emerald-500/10 p-5 transition-colors hover:border-violet-500/60"
    >
      <Image
        src="/monny/ilha/porco.webp"
        width={68}
        height={90}
        alt=""
        className="w-14 shrink-0 sm:w-16"
      />
      <span className="min-w-0 flex-1">
        <span className="font-semibold">
          {t(summary ? 'blockchainLinked' : 'blockchainTitle')}{' '}
          <span className="ml-1 inline-block rounded-md bg-violet-500/20 px-2 py-0.5 text-xs">
            {t('blockchainTest')}
          </span>
        </span>
        <span className="mt-1 block text-sm text-muted-foreground">
          {summary
            ? t('blockchainSummary', {
                total: usdt(summary.investedUsd),
                result: usdt(summary.totalUsd - summary.investedUsd),
              })
            : t('blockchainText')}
        </span>
      </span>
      <ArrowUpRight aria-hidden className="size-5 shrink-0 text-violet-500" />
    </a>
  )
}
