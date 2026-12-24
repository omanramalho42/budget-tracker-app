'use client'

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import Link from 'next/link'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useFormatter, useTranslations } from 'next-intl'

import {
  creditsKey,
  useCredits,
  useRenewalDate,
} from '@/app/(dashboard)/assistente/credits-pill'
import { GetAssistantCredits } from '@/app/(dashboard)/_actions/assistant-chat'
import {
  GetPlanChoices,
  manageSubscription,
} from '@/app/(dashboard)/planos/actions'
import { MonnyFace } from '@/components/monny'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Progress } from '@/components/ui/progress'
import { Skeleton } from '@/components/ui/skeleton'
import type { Credits } from '@/lib/assistant/credits'
import { plans } from '@/lib/plan-catalog'

import { PlanPicker } from './plan-picker'

/** Por que os planos apareceram: sem acesso, ou recurso fora do teste grátis. */
type PlanReason = 'expired' | 'voice'

type Shown =
  | { kind: 'plans'; reason: PlanReason }
  | { kind: 'credits'; cost?: number }

type PlanDialogs = {
  /** Para quem não tem plano. */
  openPlans: (reason?: PlanReason) => void
  /** Para quem tem plano ou teste, mas ficou sem créditos. */
  openCredits: (cost?: number) => void
}

const PlanDialogContext = createContext<PlanDialogs | null>(null)

export function usePlanDialog() {
  const value = useContext(PlanDialogContext)
  if (!value) throw new Error('usePlanDialog fora do PlanDialogProvider')
  return value
}

/**
 * Confere o acesso antes de abrir uma ferramenta paga. Devolve false, e mostra
 * o aviso certo, quando falta plano ou crédito. O servidor confere de novo.
 */
export function usePlanGate() {
  const client = useQueryClient()
  const { openPlans, openCredits } = usePlanDialog()
  return async (cost = 0) => {
    const problem = (credits: Credits) =>
      credits.status === 'expired'
        ? 'expired'
        : credits.remaining < cost
          ? 'credits'
          : null
    const known = client.getQueryData<Credits>(creditsKey)
    if (known && !problem(known)) return true
    let found: ReturnType<typeof problem>
    try {
      // o saldo guardado pode estar velho: só bloqueia com um novo
      found = problem(
        await client.fetchQuery({
          queryKey: creditsKey,
          queryFn: () => GetAssistantCredits(),
          staleTime: 0,
        }),
      )
    } catch {
      return true
    }
    if (found === 'expired') openPlans()
    else if (found === 'credits') openCredits(cost)
    return !found
  }
}

export function PlanDialogProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false)
  // continua preenchido enquanto a janela fecha, para o texto não sumir antes
  const [shown, setShown] = useState<Shown | null>(null)
  const value = useMemo<PlanDialogs>(() => {
    const show = (next: Shown) => {
      setShown(next)
      setOpen(true)
    }
    return {
      openPlans: (reason = 'expired') => show({ kind: 'plans', reason }),
      openCredits: (cost) => show({ kind: 'credits', cost }),
    }
  }, [])
  return (
    <PlanDialogContext.Provider value={value}>
      {children}
      <Dialog open={open} onOpenChange={setOpen}>
        {shown?.kind === 'plans' && <PlansContent reason={shown.reason} />}
        {shown?.kind === 'credits' && (
          <CreditsContent
            cost={shown.cost}
            onPlans={() => value.openPlans()}
            onClose={() => setOpen(false)}
          />
        )}
      </Dialog>
    </PlanDialogContext.Provider>
  )
}

const panel =
  'max-h-[92dvh] w-[calc(100vw-1.5rem)] overflow-y-auto rounded-3xl p-5 sm:rounded-3xl sm:p-7'

function PlansContent({ reason }: { reason: PlanReason }) {
  const t = useTranslations('PlanDialog')
  const format = useFormatter()
  const client = useQueryClient()
  // sempre do servidor: um plano ativo guardado como ausente venderia de novo
  const { data, isFetching, isError, refetch } = useQuery({
    queryKey: ['plan-choices'],
    queryFn: () => GetPlanChoices(),
    staleTime: 0,
    gcTime: 0,
    refetchOnWindowFocus: true,
  })
  const state = data?.status.state
  const loading = !data && isFetching
  useEffect(() => {
    if (state === 'active') client.invalidateQueries({ queryKey: creditsKey })
  }, [state, client])

  const owned = data && state !== 'none' ? data.status : null
  const plan = owned?.plan ? plans[owned.plan].label : ''
  const title = !owned
    ? t(reason === 'voice' ? 'voiceTitle' : 'title')
    : t(owned.state === 'active' ? 'ownedTitle' : 'pendingTitle', { plan })
  const description = loading
    ? t('loading')
    : !owned
      ? t(reason === 'voice' ? 'voiceDescription' : 'description')
      : owned.state === 'pending'
        ? t('pendingDescription')
        : owned.paidThrough
          ? t('ownedUntil', {
              date: format.dateTime(new Date(owned.paidThrough), {
                dateStyle: 'long',
              }),
            })
          : t('ownedDescription')

  return (
    <DialogContent className={`${panel} max-w-3xl`}>
      <DialogHeader className="flex-row items-center gap-4 space-y-0 pr-8 text-left">
        <MonnyFace className="size-16" />
        <div className="min-w-0 space-y-1.5">
          <DialogTitle className="text-xl leading-tight sm:text-2xl">
            {title}
          </DialogTitle>
          <DialogDescription className="text-base">
            {description}
          </DialogDescription>
        </div>
      </DialogHeader>

      {loading && (
        <div aria-hidden className="space-y-4">
          <Skeleton className="mx-auto h-14 max-w-md rounded-2xl" />
          <div className="grid gap-4 sm:grid-cols-2">
            <Skeleton className="h-80 rounded-3xl" />
            <Skeleton className="h-80 rounded-3xl" />
          </div>
        </div>
      )}
      {!data && isError && !isFetching && (
        <div role="alert" className="space-y-3 rounded-2xl border p-5 text-sm">
          <p>{t('failed')}</p>
          <Button variant="outline" onClick={() => refetch()}>
            {t('retry')}
          </Button>
        </div>
      )}
      {data && !owned && (
        <>
          {!data.ready && (
            <p role="alert" className="text-sm text-muted-foreground">
              {t('unavailable')}
            </p>
          )}
          <PlanPicker
            offers={data.offers}
            mode="checkout"
            disabled={!data.ready}
          />
          <p className="text-center text-sm text-muted-foreground">
            {t('safe')}
          </p>
        </>
      )}
      {owned && (
        <form action={manageSubscription}>
          <Button className="h-12 w-full rounded-2xl bg-violet-600 text-base text-white hover:bg-violet-700 sm:w-auto sm:px-6">
            {t(owned.state === 'active' ? 'manage' : 'fixPayment')}
          </Button>
        </form>
      )}
    </DialogContent>
  )
}

function CreditsContent({
  cost,
  onPlans,
  onClose,
}: {
  cost?: number
  onPlans: () => void
  onClose: () => void
}) {
  const t = useTranslations('CreditsDialog')
  const renewal = useRenewalDate()
  const client = useQueryClient()
  const { data } = useCredits()
  useEffect(() => {
    client.invalidateQueries({ queryKey: creditsKey })
  }, [client])
  const trial = data?.status === 'trial'

  return (
    <DialogContent className={`${panel} max-w-md`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/ilustracoes/bateria.png"
        alt=""
        width={112}
        height={112}
        className="mx-auto size-28"
      />
      <DialogHeader className="space-y-2 text-center sm:text-center">
        <DialogTitle className="text-2xl leading-tight">
          {t(data?.remaining ? 'notEnoughTitle' : 'title')}
        </DialogTitle>
        <DialogDescription className="text-base">
          {data && cost
            ? t('needs', { cost, remaining: data.remaining })
            : t('description')}
        </DialogDescription>
      </DialogHeader>
      {data && data.limit > 0 && (
        <div className="space-y-2 rounded-2xl bg-amber-500/10 p-4 text-sm">
          <Progress
            aria-hidden
            value={(data.remaining / data.limit) * 100}
            indicator="bg-amber-500"
            className="h-2 bg-amber-500/20"
          />
          <p className="font-medium">
            {t('balance', { remaining: data.remaining, limit: data.limit })}
          </p>
          {data.endsAt && (
            <p>
              {t(trial ? 'trial' : 'renews', { date: renewal(data.endsAt) })}
            </p>
          )}
        </div>
      )}
      <div className="grid gap-2">
        {trial && (
          <Button
            onClick={onPlans}
            className="h-12 rounded-2xl bg-violet-600 text-base text-white hover:bg-violet-700"
          >
            {t('seePlans')}
          </Button>
        )}
        <Button
          variant={trial ? 'ghost' : 'default'}
          className="h-12 rounded-2xl text-base"
          onClick={onClose}
        >
          {t('gotIt')}
        </Button>
        <Link
          href="/planos"
          onClick={onClose}
          className="py-2 text-center text-sm text-muted-foreground underline underline-offset-4"
        >
          {t('whatCosts')}
        </Link>
      </div>
    </DialogContent>
  )
}
