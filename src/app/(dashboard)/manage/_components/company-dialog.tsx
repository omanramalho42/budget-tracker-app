'use client'

import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  Building2,
  ChevronDown,
  Hash,
  MapPin,
  Minus,
  TrendingDown,
  TrendingUp,
} from 'lucide-react'
import { useFormatter, useLocale, useTranslations } from 'next-intl'

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { describeStatus, formatCnpj } from '@/lib/cnpj'
import type { ProductQuote } from '@/lib/company-prices'
import { formatMoney, parseDay } from '@/lib/reminders'
import { cn } from '@/lib/utils'

import { GetCompanyPrices, type ListCompanies } from '../../_actions/companies'

type Company = Awaited<ReturnType<typeof ListCompanies>>['companies'][number]

// cupons são sempre em reais
const money = (value: number) => formatMoney(value, 'BRL')
/** Com poucos produtos, a busca só ocuparia espaço. */
const SEARCH_FROM = 8

const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()

/** Quem é a loja e a cotação do que a pessoa já comprou nela. */
export function CompanyDialog({
  company,
  onClose,
}: {
  company: Company
  onClose: () => void
}) {
  const t = useTranslations('CompanyPrices')
  const tStatus = useTranslations('CompanyStatus')
  const format = useFormatter()
  const [search, setSearch] = useState('')
  const { data, isError, refetch } = useQuery({
    queryKey: ['transactions', 'company-prices', company.cnpj],
    queryFn: () => GetCompanyPrices(company.cnpj),
  })
  const place = [company.city, company.state].filter(Boolean).join(' - ')
  const status = describeStatus(company.status, tStatus)?.label
  const products =
    data?.products.filter(({ name }) => plain(name).includes(plain(search))) ??
    []
  const facts = [
    { icon: Building2, label: t('niche'), value: company.activity },
    { icon: MapPin, label: t('location'), value: place },
    {
      icon: Hash,
      label: 'CNPJ',
      value: [formatCnpj(company.cnpj), status].filter(Boolean).join(' · '),
    },
  ]
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="flex max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg flex-col gap-0 overflow-hidden rounded-2xl p-0">
        <DialogHeader className="shrink-0 border-b p-5 pr-12 text-left">
          <DialogTitle className="break-words leading-snug">
            {company.name}
          </DialogTitle>
          <DialogDescription>
            {data?.visits && data.lastVisit
              ? t('about', {
                  count: data.visits,
                  spent: money(data.spent),
                  date: format.dateTime(parseDay(data.lastVisit), {
                    dateStyle: 'medium',
                    timeZone: 'UTC',
                  }),
                })
              : company.legalName && company.legalName !== company.name
                ? company.legalName
                : t('noPurchases')}
          </DialogDescription>
        </DialogHeader>
        <div className="min-h-0 space-y-5 overflow-y-auto p-5 text-sm">
          <dl className="space-y-3">
            {facts.map(
              ({ icon: Icon, label, value }) =>
                value && (
                  <div key={label} className="flex items-start gap-3">
                    <Icon
                      aria-hidden
                      className="mt-0.5 size-4 shrink-0 text-muted-foreground"
                    />
                    <div className="min-w-0">
                      <dt className="text-xs text-muted-foreground">{label}</dt>
                      <dd className="break-words">{value}</dd>
                    </div>
                  </div>
                ),
            )}
          </dl>

          <section className="space-y-3 border-t pt-4">
            <div>
              <h3 className="font-semibold">{t('prices')}</h3>
              <p className="text-xs text-muted-foreground">{t('pricesHint')}</p>
            </div>
            {isError ? (
              <div className="flex items-center justify-between gap-3">
                {t('failed')}
                <Button variant="outline" size="sm" onClick={() => refetch()}>
                  {t('tryAgain')}
                </Button>
              </div>
            ) : !data ? (
              <div className="space-y-2">
                <Skeleton className="h-14 w-full" />
                <Skeleton className="h-14 w-full" />
              </div>
            ) : !data.products.length ? (
              <p className="rounded-xl border border-dashed p-4 text-muted-foreground">
                {t('empty')}
              </p>
            ) : (
              <>
                {data.products.length > SEARCH_FROM && (
                  <Input
                    type="search"
                    aria-label={t('search')}
                    placeholder={t('search')}
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    className="h-11 text-base sm:text-sm"
                  />
                )}
                <ul className="divide-y rounded-xl border">
                  {products.map((product) => (
                    <Quote key={product.key} product={product} />
                  ))}
                  {!products.length && (
                    <li className="p-4 text-muted-foreground">
                      {t('notFound')}
                    </li>
                  )}
                </ul>
              </>
            )}
          </section>
        </div>
      </DialogContent>
    </Dialog>
  )
}

/** Um produto na cotação. O toque abre cada preço já pago. */
function Quote({ product }: { product: ProductQuote }) {
  const t = useTranslations('CompanyPrices')
  const format = useFormatter()
  const { name, price, change, total, points, unit } = product
  const per = unit === 'kg' ? '/kg' : unit === 'l' ? '/L' : ''
  const day = (date: string) =>
    format.dateTime(parseDay(date), { dateStyle: 'short', timeZone: 'UTC' })
  return (
    <li>
      <details className="group">
        <summary className="flex cursor-pointer list-none items-center gap-3 p-3 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
          <span className="min-w-0 flex-1 break-words font-medium leading-snug">
            {name}
          </span>
          <Sparkline points={points} />
          <span className="shrink-0 text-right">
            <span className="block font-semibold tabular-nums">
              {money(price)}
              {per}
            </span>
            <Change change={change} />
          </span>
          <ChevronDown
            aria-hidden
            className="size-4 shrink-0 text-muted-foreground transition group-open:rotate-180"
          />
        </summary>
        <div className="space-y-2 px-3 pb-3 text-xs">
          {total && points.length > 2 && (
            <p className="flex items-center gap-1.5 text-muted-foreground">
              {t('sinceFirst', { date: day(points[0].date) })}
              <Change change={total} />
            </p>
          )}
          <ul className="space-y-1">
            {[...points].reverse().map((point) => (
              <li key={point.date} className="flex justify-between gap-3">
                <span className="text-muted-foreground">{day(point.date)}</span>
                <span className="tabular-nums">
                  {money(point.price)}
                  {per}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </details>
    </li>
  )
}

/** Alta em vermelho e queda em verde: aqui, subir é pagar mais. */
function Change({ change }: { change: ProductQuote['change'] }) {
  const t = useTranslations('CompanyPrices')
  const locale = useLocale()
  if (!change)
    return (
      <span className="block text-xs text-muted-foreground">
        {t('firstPrice')}
      </span>
    )
  const { amount, percent } = change
  const Icon = amount > 0 ? TrendingUp : amount < 0 ? TrendingDown : Minus
  return (
    <span
      className={cn(
        'flex items-center justify-end gap-1 text-xs font-medium tabular-nums',
        amount > 0
          ? 'text-rose-600 dark:text-rose-400'
          : amount < 0
            ? 'text-emerald-600 dark:text-emerald-400'
            : 'text-muted-foreground',
      )}
    >
      <Icon aria-hidden className="size-3.5" />
      <span className="sr-only">
        {t(amount > 0 ? 'rose' : amount < 0 ? 'fell' : 'same')}
      </span>
      {amount === 0
        ? '0%'
        : `${amount > 0 ? '+' : '−'}${Math.abs(percent).toLocaleString(locale)}%`}
    </span>
  )
}

const WIDTH = 64
const HEIGHT = 24
const PAD = 3

/** Linha do preço nas últimas compras; sem histórico, não há o que desenhar. */
function Sparkline({ points }: { points: ProductQuote['points'] }) {
  const recent = points.slice(-12)
  if (recent.length < 2) return null
  const prices = recent.map(({ price }) => price)
  const low = Math.min(...prices)
  const span = Math.max(...prices) - low
  const first = Date.parse(recent[0].date)
  const time = Date.parse(recent[recent.length - 1].date) - first
  const spots = recent.map(({ date, price }) => [
    PAD + ((Date.parse(date) - first) / time) * (WIDTH - 2 * PAD),
    span
      ? HEIGHT - PAD - ((price - low) / span) * (HEIGHT - 2 * PAD)
      : HEIGHT / 2,
  ])
  const [x, y] = spots[spots.length - 1]
  const last = prices[prices.length - 1] - prices[prices.length - 2]
  return (
    <svg
      aria-hidden
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      className={cn(
        'h-6 w-16 shrink-0',
        last > 0
          ? 'text-rose-600 dark:text-rose-400'
          : last < 0
            ? 'text-emerald-600 dark:text-emerald-400'
            : 'text-muted-foreground',
      )}
    >
      <polyline
        points={spots.map((spot) => spot.join(',')).join(' ')}
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <circle cx={x} cy={y} r={2.5} fill="currentColor" />
    </svg>
  )
}
