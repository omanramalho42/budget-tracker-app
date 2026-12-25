'use client'

import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { useFormatter, useTranslations } from 'next-intl'
import { useQuery, useQueryClient } from '@tanstack/react-query'

import { GetAssistantCredits } from '@/app/(dashboard)/_actions/assistant-chat'
import { GetPlansOverview } from '@/app/(dashboard)/planos/actions'
import { Monny } from '@/components/monny'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog'
import { Progress } from '@/components/ui/progress'
import { Skeleton } from '@/components/ui/skeleton'
import { creditsKey, useCredits } from '@/hooks/use-credits'
import type { PlanErrorReason } from '@/lib/plan-error'

import { PlanCards } from './plan-cards'

/** Sem plano, sem créditos, sem voz no teste grátis ou só olhando os planos. */
type Reason = PlanErrorReason | 'voice' | 'browse'
type Request = { reason: Reason; cost?: number }

const PlansDialogContext = createContext<
  (reason: Reason, cost?: number) => void
>(() => {})

/** Abre o aviso certo: os planos à venda ou a falta de créditos. */
export const usePlansDialog = () => useContext(PlansDialogContext)

/**
 * Confere, antes de abrir uma ferramenta paga, se a pessoa pode usá-la. Se não
 * pode, mostra o motivo e responde false. O servidor confere de novo.
 */
export function usePlanGate() {
  const showPlans = usePlansDialog()
  const client = useQueryClient()
  const { data } = useCredits()
  const checking = useRef(false)
  return async (cost = 0) => {
    const blocked = (credits: typeof data) =>
      credits &&
      (credits.status === 'expired'
        ? 'expired'
        : credits.remaining < cost && 'credits')
    if (!blocked(data)) return true
    // o saldo da tela pode ser antigo: confirma antes de barrar
    if (checking.current) return false
    checking.current = true
    const fresh = await client
      .fetchQuery({
        queryKey: creditsKey,
        queryFn: () => GetAssistantCredits(),
        staleTime: 0,
      })
      .catch(() => data)
      .finally(() => {
        checking.current = false
      })
    const reason = blocked(fresh)
    if (!reason) return true
    showPlans(reason, cost)
    return false
  }
}

/**
 * Para o que só assinantes usam, fora do teste grátis. Se a pessoa não assina,
 * mostra os planos e responde false. O servidor confere de novo.
 */
export function useSubscriberGate() {
  const showPlans = usePlansDialog()
  const client = useQueryClient()
  return async () => {
    try {
      const { status } = await client.fetchQuery({
        queryKey: creditsKey,
        queryFn: () => GetAssistantCredits(),
        staleTime: 60_000,
      })
      if (status === 'renews') return true
      showPlans('expired')
      return false
    } catch {
      return true // sem resposta: quem decide é o servidor
    }
  }
}

export function PlansDialogProvider({ children }: { children: ReactNode }) {
  const [request, setRequest] = useState<Request>({ reason: 'browse' })
  const [open, setOpen] = useState(false)
  const show = useCallback((reason: Reason, cost?: number) => {
    setRequest({ reason, cost })
    setOpen(true)
  }, [])
  return (
    <PlansDialogContext.Provider value={show}>
      {children}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-2xl overflow-y-auto rounded-3xl p-5 sm:rounded-3xl sm:p-7">
          <PlansContent
            {...request}
            onClose={() => setOpen(false)}
            onBrowse={() => show('browse')}
          />
        </DialogContent>
      </Dialog>
    </PlansDialogContext.Provider>
  )
}

function PlansContent({
  reason,
  cost = 0,
  onClose,
  onBrowse,
}: Request & { onClose: () => void; onBrowse: () => void }) {
  const t = useTranslations('PlansDialog')
  const format = useFormatter()
  const { data, isError, refetch } = useQuery({
    queryKey: ['plans', 'overview'],
    queryFn: () => GetPlansOverview(),
    staleTime: 0,
    gcTime: 0,
  })

  if (!data)
    return (
      <>
        <DialogTitle>{t('plansTitle')}</DialogTitle>
        <DialogDescription>
          {t(isError ? 'loadFailed' : 'loading')}
        </DialogDescription>
        {isError ? (
          <Button variant="outline" onClick={() => refetch()}>
            {t('tryAgain')}
          </Button>
        ) : (
          <div aria-hidden className="grid gap-4 sm:grid-cols-2">
            <Skeleton className="h-64 rounded-3xl" />
            <Skeleton className="h-64 rounded-3xl" />
          </div>
        )}
      </>
    )

  const { credits, owned } = data
  const { remaining, limit, status, endsAt } = credits
  // com plano em vigor, a falta é só de créditos: não há nada para assinar
  if (reason === 'credits' && status !== 'expired') {
    const trial = status === 'trial'
    return (
      <div className="flex flex-col items-center gap-4 text-center">
        <Monny mood="thinking" className="w-44" />
        <DialogTitle className="text-xl font-bold sm:text-2xl">
          {t(remaining > 0 ? 'fewCreditsTitle' : 'noCreditsTitle')}
        </DialogTitle>
        <div className="w-full max-w-sm space-y-2">
          <Progress
            aria-hidden
            value={limit ? (remaining / limit) * 100 : 0}
            indicator="bg-amber-500"
            className="h-2.5 bg-amber-500/20"
          />
          <p className="text-sm font-medium tabular-nums">
            {t('creditsLeft', { remaining, limit })}
            {remaining > 0 &&
              cost > remaining &&
              ` ${t('creditsNeeded', { cost })}`}
          </p>
        </div>
        <DialogDescription className="max-w-md text-base">
          {trial
            ? t('trialCredits')
            : t(owned ? 'planStillActive' : 'accessStillActive', {
                date: endsAt
                  ? format.dateTime(new Date(endsAt), {
                      day: 'numeric',
                      month: 'long',
                      timeZone: 'America/Sao_Paulo',
                    })
                  : '',
              })}
        </DialogDescription>
        <div className="flex w-full max-w-sm flex-col gap-2">
          {trial && !owned && (
            <Button
              onClick={onBrowse}
              className="h-12 rounded-full bg-violet-600 text-white hover:bg-violet-700"
            >
              {t('seePlans')}
            </Button>
          )}
          <Button
            variant="outline"
            onClick={onClose}
            className="h-12 rounded-full"
          >
            {t('gotIt')}
          </Button>
        </div>
      </div>
    )
  }

  return (
    <>
      <div className="flex items-center gap-4 pr-6">
        <Monny className="w-20 shrink-0 sm:w-24" />
        <div className="min-w-0 space-y-1.5 text-left">
          <DialogTitle className="text-xl font-bold leading-tight sm:text-2xl">
            {t(
              owned?.pending
                ? 'pendingTitle'
                : owned
                  ? 'ownedTitle'
                  : reason === 'voice'
                    ? 'voiceTitle'
                    : reason === 'browse'
                      ? 'plansTitle'
                      : 'expiredTitle',
            )}
          </DialogTitle>
          <DialogDescription>
            {t(owned ? 'ownedText' : 'plansText')}
          </DialogDescription>
        </div>
      </div>
      <PlanCards
        offers={data.offers}
        offerEnd={data.offerEnd}
        owned={owned}
        stripeReady={data.stripeReady}
      />
    </>
  )
}
