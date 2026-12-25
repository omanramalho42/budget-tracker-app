'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Check, Loader2, PhoneCall, X } from 'lucide-react'
import { useFormatter, useTranslations } from 'next-intl'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { formatMoney, parseDay } from '@/lib/reminders'
import { cn } from '@/lib/utils'

import {
  ConfirmCallEntries,
  DiscardCallEntries,
  GetMonnyCall,
  GetMonnyCallSetup,
  RequestMonnyCall,
} from '../_actions/monny-call'
import AccountPicker from '../_components/account-picker'

const callKey = ['monny-call'] as const
const POLL_MS = 3_000
/** Sem sinal da ligação depois disso, o pedido não foi atendido. */
const REQUEST_MS = 90_000

/** "Monny, me liga": conta os gastos por telefone e confirma aqui. */
export function MonnyCallCard() {
  const t = useTranslations('MonnyCall')
  const format = useFormatter()
  const client = useQueryClient()
  const [accountId, setAccountId] = useState<string | null>(null)
  /** Pedido que ainda não virou ligação, e a última que existia antes dele. */
  const [asked, setAsked] = useState<{ previous: string | null } | null>(null)
  /** A ligação acompanhada nesta tela, para contar como terminou. */
  const [followed, setFollowed] = useState<string | null>(null)

  const { data: setup } = useQuery({
    queryKey: ['monny-call-setup'],
    queryFn: () => GetMonnyCallSetup(),
  })
  const { data } = useQuery({
    queryKey: callKey,
    queryFn: () => GetMonnyCall(),
    refetchInterval: ({ state }) =>
      asked || (state.data?.call && state.data.call.state !== 'done')
        ? POLL_MS
        : false,
  })
  const call = data?.call ?? null
  const busy = Boolean(asked) || (call !== null && call.state !== 'done')

  useEffect(() => {
    if (!asked) return
    const timer = setTimeout(() => {
      setAsked(null)
      toast.error(t('failed'))
    }, REQUEST_MS)
    return () => clearTimeout(timer)
  }, [asked, t])

  useEffect(() => {
    if (!call || (asked && call.id === asked.previous)) return
    if (asked) setAsked(null)
    if (asked || call.state !== 'done') setFollowed(call.id)
  }, [asked, call])

  const request = useMutation({
    mutationFn: () => RequestMonnyCall(),
    onSuccess: (result) => {
      if (result === 'requested') setAsked({ previous: call?.id ?? null })
      else if (result === 'open') toast.info(t('alreadyCalling'))
      else toast.error(t(result === 'credits' ? 'noCredits' : 'failed'))
      return client.invalidateQueries({ queryKey: callKey })
    },
    onError: () => toast.error(t('failed')),
  })
  const confirm = useMutation({
    mutationFn: (ids: string[]) => ConfirmCallEntries({ ids, accountId }),
    onSuccess: (_, ids) => {
      // lista vazia agora é porque ela já respondeu, não porque nada foi ouvido
      setFollowed(null)
      toast.success(t('confirmed', { count: ids.length }))
      // o lançamento muda saldos, histórico e análises de outras telas
      return client.invalidateQueries()
    },
    onError: () => {
      toast.error(t('couldntConfirm'))
      return client.invalidateQueries({ queryKey: callKey })
    },
  })
  const discard = useMutation({
    mutationFn: (ids: string[]) => DiscardCallEntries(ids),
    onSuccess: () => setFollowed(null),
    onError: () => toast.error(t('couldntDiscard')),
    onSettled: () => client.invalidateQueries({ queryKey: callKey }),
  })

  const entries = data?.entries ?? []
  // quem perdeu o acesso ainda confirma o que já contou
  if (!setup || (!setup.available && !entries.length)) return null
  const ready = setup.available && setup.access && setup.phone
  const saving = confirm.isPending || discard.isPending
  const ended = !busy && call !== null && call.id === followed ? call : null
  const outcome = !ended
    ? null
    : ended.error === 'no_credits'
      ? t('noCredits')
      : ended.error === 'unread'
        ? t('unread')
        : ended.status === 'missed'
          ? t('missed')
          : ended.status !== 'answered'
            ? t('failed')
            : entries.length
              ? null
              : t('nothingHeard')

  return (
    <Card id="monny-me-liga" className="scroll-mt-20">
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 space-y-0">
        <div className="min-w-0 flex-1 basis-64 space-y-1">
          <CardTitle>{t('title')}</CardTitle>
          <CardDescription>{t('description')}</CardDescription>
        </div>
        {ready ? (
          <Button
            type="button"
            className="h-11 gap-2"
            disabled={busy || request.isPending}
            onClick={() => request.mutate()}
          >
            {busy || request.isPending ? (
              <Loader2 aria-hidden className="size-4 animate-spin" />
            ) : (
              <PhoneCall aria-hidden className="size-4" />
            )}
            {t('call')}
          </Button>
        ) : (
          setup.available && (
            <Button variant="outline" asChild>
              <Link href={setup.access ? '/configuracoes' : '/planos'}>
                {t(setup.access ? 'addPhone' : 'seePlans')}
              </Link>
            </Button>
          )
        )}
      </CardHeader>
      <CardContent className="space-y-4 text-sm">
        <p role="status" className="text-muted-foreground">
          {busy
            ? t(call?.state === 'reading' && !asked ? 'reading' : 'calling')
            : (outcome ??
              (!setup.available
                ? null
                : !setup.access
                  ? t('needsPlan')
                  : !setup.phone
                    ? t('needsPhone')
                    : setup.credits === null
                      ? t('detailsAdmin', { phone: setup.phone })
                      : t('details', {
                          phone: setup.phone,
                          credits: setup.credits,
                        })))}
        </p>
        {entries.length > 0 && data && (
          <section className="space-y-3" aria-labelledby="call-entries">
            <h3 id="call-entries" className="font-semibold">
              {t('toConfirm', { count: entries.length })}
            </h3>
            <ul className="divide-y rounded-lg border">
              {entries.map((entry) => (
                <li key={entry.id} className="flex items-center gap-2 p-3">
                  <span aria-hidden className="text-xl">
                    {entry.category?.icon ?? '🏷️'}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block break-words font-medium">
                      {entry.description}
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      {format.dateTime(parseDay(entry.date), {
                        day: 'numeric',
                        month: 'short',
                        timeZone: 'UTC',
                      })}
                      {' · '}
                      {entry.settles
                        ? t('settles')
                        : (entry.category?.name ?? t('noCategory'))}
                    </span>
                  </span>
                  <span
                    className={cn(
                      'shrink-0 font-semibold',
                      entry.type === 'income'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400',
                    )}
                  >
                    {entry.type === 'income' ? '+' : '-'}
                    {formatMoney(entry.amount, data.currency)}
                  </span>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="size-11 shrink-0"
                    disabled={saving}
                    aria-label={t('discard', { title: entry.description })}
                    onClick={() => discard.mutate([entry.id])}
                  >
                    <X aria-hidden className="size-4" />
                  </Button>
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="min-w-0 flex-1 basis-52 space-y-2">
                <Label>{t('account')}</Label>
                <AccountPicker value={accountId} onChange={setAccountId} />
              </div>
              <Button
                type="button"
                className="h-11 gap-2"
                disabled={saving}
                onClick={() => confirm.mutate(entries.map(({ id }) => id))}
              >
                {confirm.isPending ? (
                  <Loader2 aria-hidden className="size-4 animate-spin" />
                ) : (
                  <Check aria-hidden className="size-4" />
                )}
                {t('confirm', { count: entries.length })}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">{t('editHint')}</p>
          </section>
        )}
      </CardContent>
    </Card>
  )
}
