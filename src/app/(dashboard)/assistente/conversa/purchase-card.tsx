'use client'

import { useEffect, useRef, useState } from 'react'
import { useFormatter, useTranslations } from 'next-intl'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  AlertTriangle,
  CalendarDays,
  Check,
  ChevronDown,
  Circle,
  Copy,
  CreditCard,
  ExternalLink,
  Heart,
  Loader2,
  Minus,
  Package,
  PiggyBank,
  Plus,
  RefreshCw,
  ShoppingBag,
  Tag,
  Target,
  Wallet,
  X,
  type LucideIcon,
} from 'lucide-react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible'
import { Skeleton } from '@/components/ui/skeleton'
import { formatMoney, parseDay } from '@/lib/reminders'
import type {
  Purchase,
  PurchaseOffer,
  PurchaseProblem,
} from '@/lib/services/purchase-agent'
import { cn } from '@/lib/utils'
import { monthlySaving } from '@/lib/wishes'
import type { SetOfferInput } from '@/schema/purchase'

import AccountPicker from '../../_components/account-picker'
import {
  ApprovePurchase,
  GetPurchase,
  RejectPurchase,
  SetPurchaseOffer,
} from '../../_actions/purchases'
import { AddOfferToWishes } from '../../_actions/wishes'
import { AddOfferDialog } from './add-offer-dialog'

const purchaseKey = (id: string) => ['monny', 'purchase', id] as const

function useDay() {
  const format = useFormatter()
  return (day: string) =>
    format.dateTime(parseDay(day), {
      day: '2-digit',
      month: 'short',
      timeZone: 'UTC',
    })
}

/** Compra que o Monny preparou. Só vira gasto quando a pessoa aprova. */
export function PurchaseCard({
  id,
  onAsk,
}: {
  id: string
  /** Manda uma pergunta ao Monny; sem ela, as sugestões não aparecem. */
  onAsk?: (text: string) => void
}) {
  const t = useTranslations('Purchases')
  const client = useQueryClient()
  const day = useDay()
  const [accountId, setAccountId] = useState<string | null>(null)
  const [adding, setAdding] = useState<number | null>(null)
  const {
    data: purchase,
    isError,
    refetch,
  } = useQuery({
    queryKey: purchaseKey(id),
    queryFn: () => GetPurchase(id),
    // outra aba pode estar buscando: a etapa em andamento muda sozinha
    refetchInterval: ({ state }) =>
      state.data?.status === 'PENDING' &&
      state.data.steps.some(({ status }) => status === 'RUNNING')
        ? 5_000
        : false,
  })
  const refresh = () => client.invalidateQueries({ queryKey: purchaseKey(id) })

  const search = useMutation({
    mutationFn: async () => {
      const response = await fetch(`/api/assistant/purchases/${id}/search`, {
        method: 'POST',
      })
      if (!response.ok) throw new Error(`Busca respondeu ${response.status}`)
    },
    onError: () => toast.error(t('searchFailed')),
    onSettled: refresh,
  })
  const searched = useRef(false)
  const waiting = purchase?.status === 'PENDING' && purchase.needsSearch
  const { mutate: startSearch } = search
  useEffect(() => {
    // uma vez por cartão: se falhar, quem decide tentar de novo é a pessoa
    if (!waiting || searched.current) return
    searched.current = true
    startSearch()
  }, [waiting, startSearch])

  const settle = async ({ problem }: { problem: PurchaseProblem | null }) => {
    if (problem) toast.error(t(`problem_${problem}`))
    await refresh()
  }
  const failed = () => {
    toast.error(t('somethingWentWrong'))
    return refresh()
  }
  const choose = useMutation({
    mutationFn: (input: SetOfferInput) => SetPurchaseOffer(input),
    onSuccess: settle,
    onError: failed,
  })
  const approve = useMutation({
    mutationFn: (seen: Purchase) =>
      ApprovePurchase({
        id,
        seenTotal: seen.totals.total,
        acceptOver: seen.totals.over,
        accountId,
      }),
    onSuccess: async (result) => {
      if (result.problem) return settle(result)
      toast.success(t('approved'))
      // o lançamento muda saldos, histórico e análises de outras telas
      await client.invalidateQueries()
    },
    onError: failed,
  })
  const wish = useMutation({
    mutationFn: (offerId: string) => AddOfferToWishes(offerId),
    onSuccess: async () => {
      toast.success(t('wishSaved'))
      await Promise.all([
        refresh(),
        client.invalidateQueries({ queryKey: ['wishes'] }),
      ])
    },
    onError: failed,
  })
  const reject = useMutation({
    mutationFn: () => RejectPurchase(id),
    onSuccess: settle,
    onError: failed,
  })

  if (isError)
    return (
      <div className="flex w-full items-center justify-between gap-3 rounded-2xl border bg-card p-4 text-sm sm:min-w-96">
        {t('somethingWentWrong')}
        <Button variant="outline" size="sm" onClick={() => refetch()}>
          {t('tryAgain')}
        </Button>
      </div>
    )
  if (purchase === null) return null
  if (!purchase)
    return <Skeleton className="h-48 w-full rounded-2xl sm:min-w-96" />

  const { currency, totals, status } = purchase
  const money = (value: number) => formatMoney(value, currency)
  const pending = status === 'PENDING'
  const searchStep = purchase.steps.find(({ label }) => label === 'search')
  // em andamento, mas liberada para recomeçar: a busca caiu no meio
  const stuck = searchStep?.status === 'RUNNING' && purchase.needsSearch
  const searching =
    pending &&
    (search.isPending || (searchStep?.status === 'RUNNING' && !stuck))
  const searchFailed =
    !searching &&
    (stuck ||
      searchStep?.status === 'FAILED' ||
      // o pedido nem chegou ao servidor
      (search.isError && purchase.needsSearch))
  const busy =
    wish.isPending || choose.isPending || approve.isPending || reject.isPending
  const unchosen = purchase.slots.filter(
    ({ offers }) => !offers.some(({ selected }) => selected),
  ).length

  return (
    <div className="w-full min-w-0 overflow-hidden rounded-2xl border bg-card text-sm shadow-lg shadow-black/5 dark:shadow-black/30">
      <header className="flex flex-wrap items-center gap-3 border-b border-primary/20 bg-gradient-to-r from-primary/20 via-primary/10 to-transparent p-4">
        <span className="rounded-xl border border-primary/40 bg-primary/15 p-2.5 text-primary">
          <ShoppingBag aria-hidden className="size-5" />
        </span>
        <div className="min-w-0 flex-1 basis-40">
          <p className="text-xs text-muted-foreground">
            {t(`status_${status}`)}
          </p>
          <p className="break-words text-base font-semibold leading-snug">
            {purchase.title}
          </p>
          {purchase.category && (
            <p className="text-xs text-muted-foreground">
              {purchase.category.icon} {purchase.category.name}
            </p>
          )}
        </div>
        {purchase.deliveryDeadline && (
          <p className="flex items-center gap-1.5 rounded-lg border bg-background/60 px-2.5 py-1.5 text-xs font-medium">
            <CalendarDays
              aria-hidden
              className="size-3.5 text-muted-foreground"
            />
            {t('arriveBy', { date: day(purchase.deliveryDeadline) })}
          </p>
        )}
      </header>

      <div className="space-y-4 p-4">
        <Steps steps={purchase.steps} pending={pending} />
        <Budget purchase={purchase} />

        {searchFailed && pending && (
          <div
            role="alert"
            className="flex flex-wrap items-center gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3"
          >
            <AlertTriangle
              aria-hidden
              className="size-5 shrink-0 text-amber-600 dark:text-amber-400"
            />
            <p className="min-w-0 flex-1 basis-48">{t('searchFailed')}</p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => search.mutate()}
              className="shrink-0"
            >
              <RefreshCw aria-hidden />
              {t('tryAgain')}
            </Button>
          </div>
        )}

        {purchase.slots.map((slot, index) => {
          const offers = pending
            ? slot.offers
            : slot.offers.filter(({ selected }) => selected)
          if (!pending && !offers.length) return null
          const lowest = Math.min(...offers.map(({ price }) => price))
          return (
            <section key={index} className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                  <h3 className="min-w-0 break-words font-semibold">
                    {slot.recipient
                      ? t('itemFor', {
                          title: slot.title,
                          recipient: slot.recipient,
                        })
                      : slot.title}
                  </h3>
                  {pending && offers.length > 0 && (
                    <span className="rounded-full border bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                      {t('options', { count: offers.length })}
                    </span>
                  )}
                </div>
                {pending && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="shrink-0"
                    disabled={busy}
                    onClick={() => setAdding(index)}
                  >
                    <Plus aria-hidden />
                    {t('addOption')}
                  </Button>
                )}
              </div>
              {offers.length ? (
                <ul className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-3 [scrollbar-width:thin]">
                  {offers.map((offer) => (
                    <OfferCard
                      key={offer.id}
                      offer={offer}
                      money={money}
                      pending={pending}
                      busy={busy}
                      bestPrice={
                        pending && offers.length > 1 && offer.price === lowest
                      }
                      onWish={() => wish.mutate(offer.id)}
                      onStatus={(next) =>
                        choose.mutate({ itemId: offer.id, status: next })
                      }
                    />
                  ))}
                </ul>
              ) : searching ? (
                <div className="flex gap-3 overflow-hidden">
                  <Skeleton className="h-80 w-64 shrink-0 rounded-xl" />
                  <Skeleton className="h-80 w-64 shrink-0 rounded-xl" />
                </div>
              ) : (
                <p className="rounded-xl border border-dashed bg-muted/40 p-4 text-muted-foreground">
                  {t(purchase.canSearch ? 'noOffers' : 'noSearch')}
                </p>
              )}
            </section>
          )
        })}

        {totals.count > 0 && (
          <div className="space-y-2 border-t pt-3">
            <div className="flex items-end justify-between gap-3">
              <span className="text-muted-foreground">
                {t('totalLine', {
                  count: totals.count,
                  shipping: money(totals.shipping),
                })}
              </span>
              <span className="text-xl font-bold tabular-nums">
                {money(totals.total)}
              </span>
            </div>
            {pending && <Impact purchase={purchase} />}
            {pending && <SavingPlan purchase={purchase} />}
          </div>
        )}

        {pending && (
          <div className={cn('space-y-3', !totals.count && 'border-t pt-4')}>
            {totals.count > 0 && (
              <div className="space-y-1.5">
                <p className="text-xs text-muted-foreground">{t('account')}</p>
                <AccountPicker
                  value={accountId}
                  onChange={setAccountId}
                  currency={currency}
                />
              </div>
            )}
            {totals.count > 0 && unchosen > 0 && (
              <p className="text-xs text-muted-foreground">
                {t('unchosen', { count: unchosen })}
              </p>
            )}
            {!totals.count && !searching && (
              <p className="text-xs text-muted-foreground">
                {t('chooseFirst')}
              </p>
            )}
            <div className="grid gap-2 sm:grid-cols-2">
              <Button
                variant="outline"
                className="order-last sm:order-first"
                disabled={busy}
                onClick={() => reject.mutate()}
              >
                {t('cancel')}
              </Button>
              <Button
                disabled={busy || searching || !totals.count}
                variant={totals.over ? 'destructive' : 'default'}
                className={cn(!totals.over && 'shadow-lg shadow-primary/25')}
                onClick={() => approve.mutate(purchase)}
              >
                {approve.isPending && (
                  <Loader2 aria-hidden className="mr-2 size-4 animate-spin" />
                )}
                {t(totals.over ? 'approveOver' : 'approve')}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">{t('approveNote')}</p>
          </div>
        )}
        {status === 'APPROVED' && (
          <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
            <Check
              aria-hidden
              className="mt-px size-4 shrink-0 text-emerald-600 dark:text-emerald-400"
            />
            {t('approvedNote')}
          </p>
        )}

        {onAsk && (
          <FollowUps purchase={purchase} unchosen={unchosen} onAsk={onAsk} />
        )}
      </div>

      {adding !== null && (
        <AddOfferDialog
          bundleId={id}
          slot={adding}
          title={purchase.slots[adding].title}
          currency={currency}
          onDone={settle}
          onClose={() => setAdding(null)}
        />
      )}
    </div>
  )
}

const STEP_ICON = {
  PENDING: Circle,
  RUNNING: Loader2,
  DONE: Check,
  SKIPPED: Minus,
  FAILED: X,
} as const

const STEP_COLOR = {
  PENDING: 'bg-muted text-muted-foreground',
  RUNNING: 'bg-primary/15 text-primary',
  DONE: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
  SKIPPED: 'bg-muted text-muted-foreground',
  FAILED: 'bg-rose-500/15 text-rose-700 dark:text-rose-300',
} as const

/** Etapas da execução: a atual e o progresso aparecem, e o resto abre com um toque. */
function Steps({
  steps,
  pending,
}: {
  steps: Purchase['steps']
  pending: boolean
}) {
  const t = useTranslations('Purchases')
  const current =
    steps.find(({ status }) => status === 'RUNNING' || status === 'FAILED') ??
    steps.find(({ status }) => status === 'PENDING') ??
    steps.at(-1)
  const failed = pending && current?.status === 'FAILED'
  // aberta sozinha quando algo falhou, até a pessoa decidir
  const [open, setOpen] = useState<boolean | null>(null)
  const closed = steps.filter(
    ({ status }) => status === 'DONE' || status === 'SKIPPED',
  ).length
  if (!current) return null
  const Icon = STEP_ICON[current.status]
  return (
    <Collapsible
      open={open ?? failed}
      onOpenChange={setOpen}
      className="rounded-xl border bg-muted/40"
    >
      <CollapsibleTrigger className="group w-full space-y-2 rounded-xl p-3 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring">
        <span className="flex items-center gap-2">
          <Icon
            aria-hidden
            className={cn(
              'size-4 shrink-0',
              current.status === 'FAILED'
                ? 'text-rose-600 dark:text-rose-400'
                : 'text-primary',
              current.status === 'RUNNING' &&
                'animate-spin motion-reduce:animate-none',
            )}
          />
          <span className="min-w-0 flex-1 font-medium">
            {t(`step_${current.label}`)}
          </span>
          <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
            {t('stepsDone', { done: closed, total: steps.length })}
            {pending && closed === steps.length - 1 && ` · ${t('almostThere')}`}
          </span>
          <ChevronDown
            aria-hidden
            className="size-4 shrink-0 transition group-data-[state=open]:rotate-180"
          />
        </span>
        <span
          aria-hidden
          className="block h-1.5 overflow-hidden rounded-full bg-muted-foreground/20"
        >
          <span
            className="block h-full rounded-full bg-primary transition-[width] duration-500 motion-reduce:transition-none"
            style={{ width: `${(closed / steps.length) * 100}%` }}
          />
        </span>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <ol className="space-y-2 px-3 pb-3">
          {steps.map(({ label, status }) => {
            const StepIcon = STEP_ICON[status]
            return (
              <li key={label} className="flex items-center gap-2">
                <StepIcon
                  aria-hidden
                  className={cn(
                    'size-4 shrink-0',
                    status === 'DONE'
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : status === 'FAILED'
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-muted-foreground',
                    status === 'RUNNING' &&
                      'animate-spin motion-reduce:animate-none',
                  )}
                />
                <span className="flex-1">{t(`step_${label}`)}</span>
                <span
                  className={cn(
                    'shrink-0 rounded-full px-2 py-0.5 text-xs font-medium',
                    STEP_COLOR[status],
                  )}
                >
                  {t(`stepStatus_${status}`)}
                </span>
              </li>
            )
          })}
        </ol>
      </CollapsibleContent>
    </Collapsible>
  )
}

/**
 * Se a escolha cabe no teto. Antes de escolher, diz se a combinação mais barata
 * das opções caberia. Null quando não há o que comparar.
 */
function budgetFit({ slots, totals, limit }: Purchase) {
  if (limit === null) return null
  if (totals.count) return totals.over ? 'doesNotFit' : 'fits'
  if (!slots.every(({ offers }) => offers.length)) return null
  const cheapest = slots.reduce(
    (sum, { offers }) => sum + Math.min(...offers.map(({ total }) => total)),
    0,
  )
  return cheapest <= limit ? 'someFit' : null
}

/** Caixa, fatura, contas e reserva, e o teto que sai dessa conta. */
function Budget({ purchase }: { purchase: Purchase }) {
  const t = useTranslations('Purchases')
  const { inputs, limit, limitedBy, currency, status } = purchase
  const money = (value: number) => formatMoney(value, currency)
  const minus = (value: number) => `${value > 0 ? '− ' : ''}${money(value)}`
  const fit = status === 'PENDING' ? budgetFit(purchase) : null
  const rows: [Parameters<typeof t>[0], LucideIcon, string | null][] = [
    [
      'cash',
      Wallet,
      inputs.cash === null ? t('noAccounts') : money(inputs.cash),
    ],
    ['invoice', CreditCard, minus(inputs.invoice)],
    ['bills', CalendarDays, minus(inputs.bills)],
    ['reserved', PiggyBank, minus(inputs.reserved)],
    [
      'categoryLeft',
      Tag,
      inputs.categoryLeft === null ? null : money(inputs.categoryLeft),
    ],
    [
      'yourBudget',
      Target,
      inputs.budget === null ? null : money(inputs.budget),
    ],
  ]
  return (
    <section className="space-y-3 rounded-xl border bg-muted/40 p-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-medium">{t('safeLimit')}</h3>
          {limitedBy && (
            <p className="text-xs text-muted-foreground">
              {t(`limitedBy_${limitedBy}`)}
            </p>
          )}
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <p className="whitespace-nowrap text-2xl font-bold tabular-nums leading-none">
            {limit === null ? t('unknown') : money(limit)}
          </p>
          {fit && (
            <p
              className={cn(
                'flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium',
                fit === 'doesNotFit' ? STEP_COLOR.FAILED : STEP_COLOR.DONE,
              )}
            >
              {fit === 'doesNotFit' ? (
                <AlertTriangle aria-hidden className="size-3" />
              ) : (
                <Check aria-hidden className="size-3" />
              )}
              {t(fit)}
            </p>
          )}
        </div>
      </div>
      <dl className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-3">
        {rows.map(
          ([key, Icon, value]) =>
            value !== null && (
              <div
                key={key}
                className="flex min-w-0 items-center gap-2.5 rounded-lg border bg-card p-2.5"
              >
                <span className="hidden rounded-md bg-muted p-1.5 text-muted-foreground sm:block">
                  <Icon aria-hidden className="size-4" />
                </span>
                <div className="min-w-0">
                  <dt className="text-muted-foreground">{t(key)}</dt>
                  <dd className="text-sm font-semibold tabular-nums">
                    {value}
                  </dd>
                </div>
              </div>
            ),
        )}
      </dl>
    </section>
  )
}

/** Quanto sobra do teto depois da compra, ou de quanto ela passa. */
function Impact({ purchase }: { purchase: Purchase }) {
  const t = useTranslations('Purchases')
  const { totals, limit, currency } = purchase
  const money = (value: number) => formatMoney(value, currency)
  return (
    <div
      role="status"
      className={cn(
        'space-y-1 rounded-xl p-3',
        totals.over
          ? 'bg-rose-500/10 text-rose-700 dark:text-rose-300'
          : limit === null
            ? 'bg-muted text-muted-foreground'
            : 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
      )}
    >
      <p className="flex items-start gap-2">
        {totals.over && (
          <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0" />
        )}
        {limit === null || totals.left === null
          ? t('impactUnknown')
          : totals.over
            ? t('impactOver', { amount: money(-totals.left) })
            : t('impactLeft', {
                limit: money(limit),
                left: money(totals.left),
              })}
      </p>
      {totals.missingShipping && (
        <p className="text-xs">{t('missingShipping')}</p>
      )}
    </div>
  )
}

/** Para uma compra mais à frente, quanto guardar por mês até lá. */
function SavingPlan({ purchase }: { purchase: Purchase }) {
  const t = useTranslations('Purchases')
  const day = useDay()
  const { buyAt, today, totals, currency } = purchase
  const amount = buyAt && monthlySaving(totals.total, buyAt, today)
  if (!buyAt || !amount) return null
  return (
    <p className="flex items-start gap-2 rounded-xl bg-primary/10 p-3">
      <PiggyBank aria-hidden className="mt-0.5 size-4 shrink-0 text-primary" />
      {t('savingPlan', {
        date: day(buyAt),
        amount: formatMoney(amount, currency),
      })}
    </p>
  )
}

// ficam sobre a foto, de fundo branco nos dois temas
const DELIVERY_COLOR = {
  onTime: 'bg-emerald-700 text-white',
  late: 'bg-rose-700 text-white',
  unknown: 'bg-neutral-700 text-white',
  none: 'bg-neutral-700 text-white',
} as const

/** Foto do anúncio; sem ela, ou se não carregar, um desenho no lugar. */
function OfferPhoto({ url }: { url: string | null }) {
  const [broken, setBroken] = useState(false)
  if (!url || broken)
    return (
      <div className="flex h-full items-center justify-center bg-muted text-muted-foreground/60">
        <Package aria-hidden className="size-10" strokeWidth={1.25} />
      </div>
    )
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={url}
      alt=""
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setBroken(true)}
      className="size-full bg-white object-contain px-2 pb-8 pt-9"
    />
  )
}

function OfferCard({
  offer,
  money,
  pending,
  busy,
  bestPrice,
  onWish,
  onStatus,
}: {
  offer: PurchaseOffer
  money: (value: number) => string
  pending: boolean
  busy: boolean
  bestPrice: boolean
  onWish: () => void
  onStatus: (status: 'SELECTED' | 'CANDIDATE' | 'DISCARDED') => void
}) {
  const t = useTranslations('Purchases')
  const day = useDay()
  const { estimatedDeliveryAt: arrival, delivery, selected } = offer
  const badge = arrival
    ? t(delivery === 'late' ? 'arrivesLate' : 'arrives', { date: day(arrival) })
    : delivery === 'unknown'
      ? t('noDelivery')
      : null
  return (
    <li
      className={cn(
        'flex w-64 shrink-0 snap-start flex-col gap-2 rounded-xl border bg-muted/40 p-2.5 transition-colors',
        selected
          ? 'border-primary ring-1 ring-primary'
          : 'hover:border-primary/50',
      )}
    >
      <div className="relative h-44 overflow-hidden rounded-lg">
        <OfferPhoto url={offer.imageUrl} />
        <div className="absolute inset-x-1.5 top-1.5 flex flex-wrap gap-1 pr-8 text-[11px] font-medium">
          {offer.isPrimaryPick && (
            <span className="rounded-full bg-primary px-2 py-0.5 text-primary-foreground">
              {t('monnyPick')}
            </span>
          )}
          {bestPrice && (
            <span className="rounded-full bg-emerald-700 px-2 py-0.5 text-white">
              {t('bestPrice')}
            </span>
          )}
          {offer.example && (
            <span className="rounded-full bg-amber-300 px-2 py-0.5 text-amber-950">
              {t('example')}
            </span>
          )}
        </div>
        {badge && (
          <span
            className={cn(
              'absolute bottom-1.5 left-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium',
              DELIVERY_COLOR[delivery],
            )}
          >
            {badge}
          </span>
        )}
        {pending && !selected && (
          <button
            type="button"
            aria-label={t('discard', { title: offer.title })}
            disabled={busy}
            onClick={() => onStatus('DISCARDED')}
            className="absolute right-0 top-0 p-1.5 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
          >
            <span className="block rounded-full bg-neutral-700 p-1 text-white transition-colors hover:bg-neutral-900">
              <X aria-hidden className="size-3.5" />
            </span>
          </button>
        )}
      </div>
      <p className="line-clamp-2 min-w-0 break-words font-medium leading-snug">
        {offer.title}
      </p>
      <div className="mt-auto">
        <p className="text-lg font-bold tabular-nums">{money(offer.price)}</p>
        <p className="text-xs text-muted-foreground">
          {[
            offer.merchant,
            offer.shippingCost === null
              ? t('shippingUnknown')
              : offer.shippingCost === 0
                ? t('shippingFree')
                : t('shippingCost', { amount: money(offer.shippingCost) }),
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>
      </div>
      {pending && offer.url && (
        <a
          href={offer.url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex w-fit items-center gap-1 text-xs text-primary underline-offset-4 hover:underline"
        >
          {t('seeAtStore')}
          <ExternalLink aria-hidden className="size-3" />
        </a>
      )}
      {pending && (
        <Button
          size="sm"
          variant={selected ? 'secondary' : 'default'}
          aria-pressed={selected}
          disabled={busy}
          onClick={() => onStatus(selected ? 'CANDIDATE' : 'SELECTED')}
        >
          {selected && <Check aria-hidden className="mr-1.5 size-4" />}
          {t(selected ? 'chosen' : 'wantThis')}
        </Button>
      )}
      {(pending || offer.wished) && !offer.payment && (
        <Button
          size="sm"
          variant="ghost"
          disabled={busy || offer.wished}
          onClick={onWish}
        >
          <Heart
            aria-hidden
            className={cn('mr-1.5 size-4', offer.wished && 'fill-current')}
          />
          {t(offer.wished ? 'wished' : 'addWish')}
        </Button>
      )}
      {offer.payment && <Payment payment={offer.payment} />}
    </li>
  )
}

/** Liberado depois da aprovação: a pessoa conclui no banco ou na loja. */
function Payment({
  payment,
}: {
  payment: NonNullable<PurchaseOffer['payment']>
}) {
  const t = useTranslations('Purchases')
  if (payment.kind === 'none')
    return <p className="text-xs text-muted-foreground">{t('payYourself')}</p>
  if (payment.kind === 'link')
    return (
      <Button size="sm" asChild>
        <a href={payment.url} target="_blank" rel="noopener noreferrer">
          {t('goToPayment')}
          <ExternalLink aria-hidden className="ml-1.5 size-4" />
        </a>
      </Button>
    )
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(payment.code)
      toast.success(t('pixCopied'))
    } catch {
      toast.error(t('somethingWentWrong'))
    }
  }
  return (
    <Button size="sm" onClick={copy}>
      <Copy aria-hidden className="mr-1.5 size-4" />
      {t('copyPix')}
    </Button>
  )
}

/** Próximas perguntas que fazem sentido no estado da compra. */
function FollowUps({
  purchase,
  unchosen,
  onAsk,
}: {
  purchase: Purchase
  unchosen: number
  onAsk: (text: string) => void
}) {
  const t = useTranslations('Purchases')
  const { title, status, totals, limitedBy, inputs, deliveryDeadline } =
    purchase
  const chips =
    status === 'PENDING'
      ? [
          totals.over && t('askCheaper', { title }),
          totals.over && limitedBy === 'category' && t('askWhereToCut'),
          !totals.over && inputs.reserved > 0 && t('askReserve'),
          !deliveryDeadline && t('askDeadline', { title }),
          unchosen > 0 && t('askHelpChoose', { title }),
        ]
      : status === 'APPROVED'
        ? [t('askMonthAfter'), t('askSaveBack', { title })]
        : [t('askAgain', { title })]
  const visible = chips.filter((chip) => chip !== false).slice(0, 3)
  if (!visible.length) return null
  return (
    <div className="flex flex-wrap gap-2">
      {visible.map((chip) => (
        <button
          key={chip}
          type="button"
          onClick={() => onAsk(chip)}
          className="min-h-9 rounded-full border px-3 py-1.5 text-left text-xs font-medium transition hover:border-primary/60 hover:bg-primary/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"
        >
          {chip}
        </button>
      ))}
    </div>
  )
}
