'use client'

import { useState } from 'react'
import Link from 'next/link'
import {
  CalendarClock,
  Check,
  HandCoins,
  Loader2,
  Receipt,
  Send,
} from 'lucide-react'
import { useFormatter, useTranslations } from 'next-intl'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { reminderErrorReason } from '@/lib/reminder-error'
import {
  formatHour,
  formatMoney,
  parseDay,
  remindersKey,
} from '@/lib/reminders'

import type { SavedReminderDraft } from '../../_actions/assistant-chat'
import { GetReminders, SaveReminderDraft } from '../../_actions/reminders'
import { InviteDialog } from '../invite-dialog'

/** Conta ou cobrança que o Monny preparou. Só é cadastrada com o toque. */
export function ReminderDraftCard({ draft }: { draft: SavedReminderDraft }) {
  const t = useTranslations('Monny')
  const tReminders = useTranslations('Reminders')
  const format = useFormatter()
  const client = useQueryClient()
  const { data, currency } = draft
  const receivable = data.kind === 'receivable'
  const [inviting, setInviting] = useState(false)
  const save = useMutation({
    mutationFn: () => SaveReminderDraft(draft.id),
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: ['monny', 'conversation'] }),
        client.invalidateQueries({ queryKey: remindersKey }),
      ])
    },
    onError: (error) =>
      toast.error(tReminders(`errors.${reminderErrorReason(error) ?? 'save'}`)),
  })
  const saved = draft.reminderId !== null
  // o convite usa o lembrete como está agora, que pode ter mudado depois
  const { data: reminders } = useQuery({
    queryKey: remindersKey,
    queryFn: () => GetReminders(),
    enabled: saved && receivable,
  })
  const reminder = reminders?.find(({ id }) => id === draft.reminderId)
  const day = (date: string) =>
    format.dateTime(parseDay(date), { dateStyle: 'short', timeZone: 'UTC' })
  const Icon = receivable ? HandCoins : Receipt

  return (
    <div className="w-full space-y-3 rounded-2xl border border-primary/40 bg-card p-4 text-sm shadow-sm sm:min-w-80">
      <div className="flex items-start gap-3">
        <span className="rounded-xl bg-primary/10 p-2 text-primary">
          <Icon aria-hidden className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-xs text-muted-foreground">
            {t(receivable ? 'draftReceivable' : 'draftPayable')}
          </p>
          <p className="break-words font-semibold">{data.title}</p>
        </div>
        <p className="font-semibold tabular-nums">
          {formatMoney(data.amount, currency)}
        </p>
      </div>
      <div className="space-y-1 text-muted-foreground">
        <p className="flex items-center gap-2">
          <CalendarClock aria-hidden className="size-4 shrink-0" />
          {day(data.dueDate)}
          {data.recurrence && ` · ${tReminders(data.recurrence)}`}
        </p>
        <p className="text-xs">
          {t(receivable ? 'draftReceivableNotice' : 'draftNotice', {
            time: formatHour(data.hour),
            days: data.daysBefore,
          })}
        </p>
      </div>
      {saved ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-auto flex items-center gap-1.5 font-medium text-emerald-700 dark:text-emerald-300">
            <Check aria-hidden className="size-4" />
            {t('draftSaved')}
          </span>
          <Button variant="outline" size="sm" asChild>
            <Link href="/assistente#lembretes">{t('draftOpen')}</Link>
          </Button>
          {receivable && reminder && (
            <Button
              size="sm"
              className="w-full"
              onClick={() => setInviting(true)}
            >
              <Send aria-hidden className="mr-2 size-4" />
              {t('draftInvite')}
            </Button>
          )}
        </div>
      ) : (
        <Button
          className="w-full"
          disabled={save.isPending}
          onClick={() => save.mutate()}
        >
          {save.isPending && (
            <Loader2 aria-hidden className="mr-2 size-4 animate-spin" />
          )}
          {t('draftSave')}
        </Button>
      )}
      {inviting && reminder && (
        <InviteDialog
          reminder={reminder}
          amount={formatMoney(reminder.remaining, reminder.currency)}
          date={day(reminder.dueDate)}
          onClose={() => setInviting(false)}
        />
      )}
    </div>
  )
}
