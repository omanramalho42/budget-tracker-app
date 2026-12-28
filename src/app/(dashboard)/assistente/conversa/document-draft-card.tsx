'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  Check,
  CreditCard,
  FileText,
  Loader2,
  ReceiptText,
  Send,
  TriangleAlert,
} from 'lucide-react'
import { useFormatter, useTranslations } from 'next-intl'
import { toast } from 'sonner'

import { achievementsKey } from '@/components/achievements/use-achievements'
import { Button } from '@/components/ui/button'
import type { DocumentView } from '@/lib/assistant/document-view'
import { formatMoney, parseDay } from '@/lib/reminders'
import { playUiSound } from '@/lib/ui-sounds'
import { cn } from '@/lib/utils'

import {
  DiscardDocumentDraft,
  SaveDocumentDraft,
} from '../../_actions/document-drafts'
import AccountPicker from '../../_components/account-picker'

const ICONS = {
  receipt: ReceiptText,
  invoice: FileText,
  card_statement: CreditCard,
  transfer: Send,
  message: ReceiptText,
}

// o leitor só trabalha com documentos em reais
const CURRENCY = 'BRL'

/** Documento lido de uma foto. Só vira lançamento com o toque. */
export function DocumentDraftCard({ draft }: { draft: DocumentView }) {
  const t = useTranslations('Monny')
  const format = useFormatter()
  const client = useQueryClient()
  const [direction, setDirection] = useState(draft.direction)
  const [accountId, setAccountId] = useState(draft.accountId)
  const statement = draft.kind === 'card_statement'
  const expense = direction === 'expanse'
  const Icon = ICONS[draft.kind]
  const refresh = () =>
    client.invalidateQueries({ queryKey: ['monny', 'conversation'] })
  const save = useMutation({
    mutationFn: () => SaveDocumentDraft({ id: draft.id, direction, accountId }),
    onSuccess: async () => {
      playUiSound(expense ? 'money-out' : 'money-in')
      await Promise.all([
        refresh(),
        ...[['overview'], ['accounts'], ['transactions'], achievementsKey].map(
          (queryKey) => client.invalidateQueries({ queryKey }),
        ),
      ])
    },
    onError: () =>
      toast.error(t('documentSaveFailed'), { position: 'top-center' }),
  })
  const discard = useMutation({
    mutationFn: () => DiscardDocumentDraft(draft.id),
    onSuccess: refresh,
    onError: () =>
      toast.error(t('documentSaveFailed'), { position: 'top-center' }),
  })
  const busy = save.isPending || discard.isPending
  const pending = draft.status === 'pending'

  const day = (date: string) =>
    format.dateTime(parseDay(date), { dateStyle: 'short', timeZone: 'UTC' })
  // a categoria lida era do outro tipo se a pessoa inverteu
  const category =
    (direction === draft.readDirection && draft.category) ||
    (expense && draft.suggestedCategory) ||
    t('documentNoCategory')
  const warnings = (['date', 'total', 'installments'] as const).filter(
    (key) => draft.warnings[key],
  )

  return (
    <div
      className={cn(
        'w-full space-y-3 rounded-2xl border border-primary/40 bg-card p-4 text-sm shadow-sm sm:min-w-80',
        draft.status === 'discarded' && 'opacity-60',
      )}
    >
      <div className="flex items-start gap-3">
        <span className="rounded-xl bg-primary/10 p-2 text-primary">
          <Icon aria-hidden className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-xs text-muted-foreground">
            {t(`document_${draft.kind}`)}
          </p>
          <p className="break-words font-semibold">
            {draft.title ?? t('documentUntitled')}
          </p>
        </div>
        <p className="shrink-0 font-semibold tabular-nums">
          {formatMoney(draft.amount, CURRENCY)}
        </p>
      </div>

      <p className="text-muted-foreground">
        {statement
          ? t('documentDue', { date: day(draft.date) })
          : `${day(draft.date)} · ${category}`}
        {expense &&
          draft.installments > 1 &&
          ` · ${t('documentInstallments', { count: draft.installments })}`}
      </p>

      {draft.lines.length > 0 && (
        <details>
          <summary className="cursor-pointer py-1 font-medium">
            {t(statement ? 'documentEntries' : 'documentItems', {
              count: draft.lines.length,
            })}
          </summary>
          <ul className="mt-1 max-h-56 space-y-1.5 overflow-y-auto pr-1">
            {draft.lines.map((line, index) => (
              <li key={index} className="flex justify-between gap-3">
                <span className="min-w-0 break-words">
                  {line.date && (
                    <span className="text-muted-foreground">
                      {day(line.date)}{' '}
                    </span>
                  )}
                  {line.name}
                </span>
                <span className="shrink-0 tabular-nums">
                  {formatMoney(line.amount, CURRENCY)}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}

      {pending &&
        warnings.map((key) => (
          <p
            key={key}
            className="flex gap-2 text-xs text-amber-700 dark:text-amber-300"
          >
            <TriangleAlert aria-hidden className="size-4 shrink-0" />
            {t(`documentWarning_${key}`)}
          </p>
        ))}

      {draft.status === 'saved' ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-auto flex items-center gap-1.5 font-medium text-emerald-700 dark:text-emerald-300">
            <Check aria-hidden className="size-4" />
            {t('draftSaved')}
          </span>
          <Button variant="outline" size="sm" asChild>
            <Link href="/transactions">{t('documentOpen')}</Link>
          </Button>
        </div>
      ) : draft.status === 'discarded' ? (
        <p className="font-medium">{t('documentDiscarded')}</p>
      ) : (
        <>
          {!statement && (
            <div
              role="group"
              aria-label={t('documentType')}
              className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1"
            >
              {(['expanse', 'income'] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  disabled={busy}
                  aria-pressed={direction === value}
                  onClick={() => setDirection(value)}
                  className={cn(
                    'min-h-10 rounded-lg font-medium text-muted-foreground transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring',
                    direction === value &&
                      'bg-background text-foreground shadow-sm',
                  )}
                >
                  {t(value === 'income' ? 'documentIncome' : 'documentExpense')}
                </button>
              ))}
            </div>
          )}
          <AccountPicker
            value={accountId}
            onChange={setAccountId}
            currency={CURRENCY}
            type={statement ? 'CREDIT_CARD' : undefined}
          />
          <div className="flex gap-2">
            <Button
              variant="outline"
              className="h-11"
              disabled={busy}
              onClick={() => discard.mutate()}
            >
              {t('documentDiscard')}
            </Button>
            <Button
              className="h-11 flex-1"
              disabled={busy}
              onClick={() => save.mutate()}
            >
              {save.isPending && (
                <Loader2 aria-hidden className="mr-2 size-4 animate-spin" />
              )}
              {t('draftSave')}
            </Button>
          </div>
        </>
      )}
    </div>
  )
}
