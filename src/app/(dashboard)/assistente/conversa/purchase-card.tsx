'use client'

import { useEffect, useRef, useState } from 'react'
import { useFormatter, useTranslations } from 'next-intl'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  AlertTriangle,
  Check,
  ChevronDown,
  Circle,
  Copy,
  ExternalLink,
  Loader2,
  Minus,
  Plus,
  ShoppingBag,
  X,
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
import type { SetOfferInput } from '@/schema/purchase'

import AccountPicker from '../../_components/account-picker'
import {
  ApprovePurchase,
  GetPurchase,
  RejectPurchase,
  SetPurchaseOffer,
} from '../../_actions/purchases'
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
  const busy = choose.isPending || approve.isPending || reject.isPending
  const unchosen = purchase.slots.filter(
    ({ offers }) => !offers.some(({ selected }) => selected),
  ).length

  return (
    <div className="w-full min-w-0 space-y-4 rounded-2xl border border-primary/40 bg-card p-4 text-sm shadow-sm">
      <div className="flex items-start gap-3">
        <span className="rounded-xl bg-primary/10 p-2 text-primary">
          <ShoppingBag aria-hidden className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-xs text-muted-foreground">
            {t(`status_${status}`)}
          </p>
          <p className="break-words font-semibold">{purchase.title}</p>
          <p className="text-xs text-muted-foreground">
            {[
              purchase.category &&
                `${purchase.category.icon} ${purchase.category.name}`,
              purchase.deliveryDeadline &&
                t('arriveBy', { date: day(purchase.deliveryDeadline) }),
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
        </div>
      </div>

      <Steps steps={purchase.steps} />
      <Budget purchase={purchase} />

      {searchFailed && pending && (
        <div className="flex items-center justify-between gap-3 rounded-xl bg-muted p-3">
          {t('searchFailed')}
          <Button
            variant="outline"
            size="sm"
            onClick={() => search.mutate()}
            className="shrink-0"
          >
            {t('tryAgain')}
          </Button>
        </div>
      )}

      {purchase.slots.map((slot, index) => {
        const offers = pending
          ? slot.offers
          : slot.offers.filter(({ selected }) => selected)
        if (!pending && !offers.length) return null
        return (
          <section key={index} className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h3 className="min-w-0 truncate font-medium">
                {slot.recipient
                  ? t('itemFor', {
                      title: slot.title,
                      recipient: slot.recipient,
                    })
                  : slot.title}
              </h3>
              {pending && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-8 shrink-0 gap-1 px-2 text-xs"
                  disabled={busy}
                  onClick={() => setAdding(index)}
                >
                  <Plus aria-hidden className="size-3.5" />
                  {t('addOption')}
                </Button>
              )}
            </div>
            {offers.length ? (
              <ul className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-2">
                {offers.map((offer) => (
                  <OfferCard
                    key={offer.id}
                    offer={offer}
                    money={money}
                    pending={pending}
                    busy={busy}
                    onStatus={(next) =>
                      choose.mutate({ itemId: offer.id, status: next })
                    }
                  />
                ))}
              </ul>
            ) : searching ? (
              <div className="flex gap-3 overflow-hidden">
                <Skeleton className="h-36 w-52 shrink-0 rounded-xl" />
                <Skeleton className="h-36 w-52 shrink-0 rounded-xl" />
              </div>
            ) : (
              <p className="rounded-xl border border-dashed p-3 text-muted-foreground">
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
            <span className="text-lg font-bold tabular-nums">
              {money(totals.total)}
            </span>
          </div>
          {pending && <Impact purchase={purchase} />}
        </div>
      )}

      {pending && (
        <div className="space-y-3">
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

/** Etapas da execução: a atual aparece, e o resto abre com um toque. */
function Steps({ steps }: { steps: Purchase['steps'] }) {
  const t = useTranslations('Purchases')
  const current =
    steps.find(({ status }) => status === 'RUNNING' || status === 'FAILED') ??
    steps.find(({ status }) => status === 'PENDING') ??
    steps.at(-1)
  const closed = steps.filter(
    ({ status }) => status === 'DONE' || status === 'SKIPPED',
  ).length
  if (!current) return null
  const Icon = STEP_ICON[current.status]
  return (
    <Collapsible className="rounded-xl bg-muted/60">
      <CollapsibleTrigger className="group flex min-h-11 w-full items-center gap-2 px-3 py-2 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring">
        <Icon
          aria-hidden
          className={cn(
            'size-4 shrink-0 text-primary',
            current.status === 'RUNNING' &&
              'animate-spin motion-reduce:animate-none',
          )}
        />
        <span className="min-w-0 flex-1 truncate">
          {t(`step_${current.label}`)}
        </span>
        <span className="text-xs tabular-nums text-muted-foreground">
          {t('stepsDone', { done: closed, total: steps.length })}
        </span>
        <ChevronDown
          aria-hidden
          className="size-4 shrink-0 transition group-data-[state=open]:rotate-180"
        />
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
                <span className="text-xs text-muted-foreground">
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

/** Caixa, fatura, contas e reserva, e o teto que sai dessa conta. */
function Budget({ purchase }: { purchase: Purchase }) {
  const t = useTranslations('Purchases')
  const { inputs, limit, limitedBy, currency } = purchase
  const money = (value: number) => formatMoney(value, currency)
  const rows = [
    { key: 'cash', value: inputs.cash, minus: false },
    { key: 'invoice', value: inputs.invoice, minus: true },
    { key: 'bills', value: inputs.bills, minus: true },
    { key: 'reserved', value: inputs.reserved, minus: true },
  ] as const
  return (
    <div className="space-y-3 rounded-xl border p-3">
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="text-muted-foreground">{t('safeLimit')}</p>
          {limitedBy && (
            <p className="text-xs text-muted-foreground">
              {t(`limitedBy_${limitedBy}`)}
            </p>
          )}
        </div>
        <p className="whitespace-nowrap text-xl font-bold tabular-nums">
          {limit === null ? t('unknown') : money(limit)}
        </p>
      </div>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-2 border-t pt-3 text-xs">
        {rows.map(({ key, value, minus }) => (
          <div key={key} className="min-w-0">
            <dt className="text-muted-foreground">{t(key)}</dt>
            <dd className="font-medium tabular-nums">
              {value === null
                ? t('noAccounts')
                : `${minus && value > 0 ? '− ' : ''}${money(value)}`}
            </dd>
          </div>
        ))}
        {inputs.categoryLeft !== null && (
          <div className="min-w-0">
            <dt className="text-muted-foreground">{t('categoryLeft')}</dt>
            <dd className="font-medium tabular-nums">
              {money(inputs.categoryLeft)}
            </dd>
          </div>
        )}
        {inputs.budget !== null && (
          <div className="min-w-0">
            <dt className="text-muted-foreground">{t('yourBudget')}</dt>
            <dd className="font-medium tabular-nums">{money(inputs.budget)}</dd>
          </div>
        )}
      </dl>
    </div>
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

const DELIVERY_COLOR = {
  onTime: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
  late: 'bg-rose-500/15 text-rose-700 dark:text-rose-300',
  unknown: 'bg-muted text-muted-foreground',
  none: 'bg-muted text-muted-foreground',
} as const

function OfferCard({
  offer,
  money,
  pending,
  busy,
  onStatus,
}: {
  offer: PurchaseOffer
  money: (value: number) => string
  pending: boolean
  busy: boolean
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
        'flex w-56 shrink-0 snap-start flex-col gap-2 rounded-xl border bg-background p-3',
        selected && 'border-primary ring-1 ring-primary',
      )}
    >
      <div className="flex min-h-5 flex-wrap items-center gap-1 text-[11px] font-medium">
        {offer.isPrimaryPick && (
          <span className="rounded-full bg-primary/15 px-2 py-0.5 text-primary">
            {t('monnyPick')}
          </span>
        )}
        {offer.example && (
          <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-amber-700 dark:text-amber-300">
            {t('example')}
          </span>
        )}
        {badge && (
          <span
            className={cn('rounded-full px-2 py-0.5', DELIVERY_COLOR[delivery])}
          >
            {badge}
          </span>
        )}
      </div>
      <div className="flex items-start justify-between gap-2">
        <p className="line-clamp-2 min-w-0 break-words font-medium leading-snug">
          {offer.title}
        </p>
        {pending && !selected && (
          <button
            type="button"
            aria-label={t('discard', { title: offer.title })}
            disabled={busy}
            onClick={() => onStatus('DISCARDED')}
            className="-m-2 shrink-0 rounded-full p-2 text-muted-foreground hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"
          >
            <X aria-hidden className="size-3.5" />
          </button>
        )}
      </div>
      <div className="mt-auto">
        <p className="text-base font-bold tabular-nums">{money(offer.price)}</p>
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
