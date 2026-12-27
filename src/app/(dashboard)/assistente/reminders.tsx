'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Bell,
  BellOff,
  BellRing,
  Check,
  Mail,
  MessageCircle,
  MoreVertical,
  Pencil,
  Plus,
  Repeat,
  Trash2,
} from 'lucide-react'
import { toast } from 'sonner'

import SkeletonWrapper from '@/components/skeleton-wrapper'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  daysUntil,
  formatMoney,
  localToday,
  MAX_RECEIVABLES,
  parseDay,
  REMINDER_KINDS,
  remindersKey,
  whatsappLink,
  type ReminderKind,
} from '@/lib/reminders'
import { reminderErrorReason } from '@/lib/reminder-error'
import { cn } from '@/lib/utils'

import {
  DeleteReminder,
  GetReminderAccess,
  GetReminders,
  PauseReminder,
  RejectPaidClaim,
  type ReminderItem,
} from '../_actions/reminders'
import { BillCalendar } from './bill-calendar'
import { InviteDialog } from './invite-dialog'
import { PayDialog } from './pay-dialog'
import { ReceivableChart } from './receivable-chart'
import { ReceivableGuide } from './receivable-guide'
import { ReminderDialog } from './reminder-dialog'
import { creationEvent, type CreationView } from './creation-tabs'

function totalOf(reminders: ReminderItem[]) {
  // a moeda é a de quando o lembrete foi criado: somamos por moeda
  const sums = new Map<string, number>()
  for (const { currency, remaining } of reminders)
    sums.set(currency, (sums.get(currency) ?? 0) + remaining)
  return Array.from(sums, ([currency, amount]) =>
    formatMoney(amount, currency),
  ).join(' + ')
}

export default function Reminders() {
  const t = useTranslations('Reminders')
  const client = useQueryClient()
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: remindersKey,
    queryFn: () => GetReminders(),
  })
  const { data: access } = useQuery({
    queryKey: [...remindersKey, 'access'],
    queryFn: () => GetReminderAccess(),
  })
  const [kind, setKind] = useState<ReminderKind>('payable')
  // a trilha de primeiros passos abre direto em "Me devem"
  useEffect(() => {
    const asked = new URLSearchParams(location.search).get('lembretes')
    if (asked === 'receivable') setKind(asked)
  }, [])
  const [editor, setEditor] = useState<ReminderItem | 'new' | null>(null)
  const [paying, setPaying] = useState<ReminderItem | null>(null)
  const [removal, setRemoval] = useState<ReminderItem | null>(null)
  const remove = useMutation({
    mutationFn: (id: string) => DeleteReminder(id),
    onSuccess: async () => {
      setRemoval(null)
      await client.invalidateQueries({ queryKey: remindersKey })
      toast.success(t('deleted'))
    },
    onError: () => toast.error(t('couldntDelete')),
  })
  const items = data?.filter((item) => item.kind === kind) ?? []
  const active = items.filter((item) => !item.paused).length
  const full = kind === 'receivable' && active >= MAX_RECEIVABLES
  useEffect(() => {
    const handleCreation = (event: Event) => {
      const request = (
        event as CustomEvent<{ view: CreationView; handled: boolean }>
      ).detail
      if (request.view === 'assistant' || !data || !access?.allowed) return
      if (
        request.view === 'receivable' &&
        data.filter((item) => item.kind === 'receivable' && !item.paused)
          .length >= MAX_RECEIVABLES
      )
        return
      request.handled = true
      setKind(request.view)
      setEditor('new')
    }
    window.addEventListener(creationEvent, handleCreation)
    return () => window.removeEventListener(creationEvent, handleCreation)
  }, [access?.allowed, data])

  return (
    <Card id="lembretes" className="scroll-mt-20">
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 space-y-0">
        <div className="space-y-1">
          <CardTitle>{t('title')}</CardTitle>
          <CardDescription>{t('description')}</CardDescription>
        </div>
        <Button
          type="button"
          disabled={!data || !access?.allowed || full}
          onClick={() => setEditor('new')}
        >
          <Plus className="mr-2 h-4 w-4" />
          {t(kind === 'payable' ? 'newPayable' : 'newReceivable')}
        </Button>
      </CardHeader>
      <CardContent className="space-y-4">
        {access && !access.allowed && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-violet-500/40 bg-violet-500/10 p-4">
            <div className="min-w-0 flex-1 basis-60 space-y-1 text-sm">
              <p className="font-semibold">{t('planTitle')}</p>
              <p className="text-muted-foreground">
                {t(data?.length ? 'planTextSaved' : 'planText')}
              </p>
            </div>
            <Button size="sm" asChild>
              <Link href="/planos">{t('seePlans')}</Link>
            </Button>
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Tabs
            value={kind}
            onValueChange={(value) => setKind(value as ReminderKind)}
          >
            <TabsList>
              {REMINDER_KINDS.map((value) => (
                <TabsTrigger key={value} value={value}>
                  {t(value)}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
          {items.length > 0 && (
            <p className="text-sm font-medium">
              {t('total', { total: totalOf(items) })}
            </p>
          )}
        </div>
        {data && access?.allowed && kind === 'receivable' && (
          <p className="text-sm text-muted-foreground">
            {t(full ? 'limitReached' : 'limitUsed', {
              active,
              max: MAX_RECEIVABLES,
            })}
          </p>
        )}
        {data && kind === 'receivable' && (
          <ReceivableGuide invited={items.some(({ invite }) => invite)} />
        )}
        {data && kind === 'receivable' && <ReceivableChart items={items} />}
        {isError ? (
          <div className="space-y-2">
            <p role="alert" className="text-sm text-muted-foreground">
              {t('couldntLoad')}
            </p>
            <Button variant="outline" onClick={() => refetch()}>
              {t('tryAgain')}
            </Button>
          </div>
        ) : (
          <SkeletonWrapper isLoading={isLoading}>
            {items.length === 0 ? (
              <p className="py-2 text-sm text-muted-foreground">
                {t(kind === 'payable' ? 'emptyPayable' : 'emptyReceivable')}
              </p>
            ) : (
              <div className="space-y-4">
                {kind === 'payable' && <BillCalendar items={items} />}
                <ul className="divide-y rounded-lg border">
                  {items.map((item) => (
                    <ReminderRow
                      key={item.id}
                      item={item}
                      allowed={access?.allowed ?? false}
                      onPay={() => setPaying(item)}
                      onEdit={() => setEditor(item)}
                      onDelete={() => setRemoval(item)}
                    />
                  ))}
                </ul>
              </div>
            )}
          </SkeletonWrapper>
        )}
        <Link
          href="/configuracoes#notificacoes"
          className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:underline"
        >
          <Bell className="h-4 w-4" /> {t('channels')}
        </Link>
      </CardContent>
      {editor && access && (
        <ReminderDialog
          key={`${kind}-${editor === 'new' ? 'new' : editor.id}`}
          kind={kind}
          reminder={editor === 'new' ? undefined : editor}
          available={access.channels}
          onClose={() => setEditor(null)}
          onSwitchKind={(next) => {
            if (!data) return
            if (
              next === 'receivable' &&
              data.filter((item) => item.kind === 'receivable' && !item.paused)
                .length >= MAX_RECEIVABLES
            )
              return
            setKind(next)
            setEditor('new')
          }}
        />
      )}
      {paying && (
        <PayDialog reminder={paying} onClose={() => setPaying(null)} />
      )}
      <AlertDialog
        open={Boolean(removal)}
        onOpenChange={(open) => {
          if (!open && !remove.isPending) setRemoval(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t('deleteTitle', { title: removal?.title ?? '' })}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t('deleteDescription')}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={remove.isPending}>
              {t('cancel')}
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={remove.isPending}
              onClick={(event) => {
                event.preventDefault()
                if (removal) remove.mutate(removal.id)
              }}
            >
              {t('delete')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  )
}

function ReminderRow({
  item,
  allowed,
  onPay,
  onEdit,
  onDelete,
}: {
  item: ReminderItem
  /** Sem o plano, dá para pagar, pausar e excluir o que já existe. */
  allowed: boolean
  onPay: () => void
  onEdit: () => void
  onDelete: () => void
}) {
  const t = useTranslations('Reminders')
  const locale = useLocale()
  const due = parseDay(item.dueDate)
  const days = daysUntil(due, parseDay(localToday()))
  const date = new Intl.DateTimeFormat(locale, {
    dateStyle: 'short',
    timeZone: 'UTC',
  }).format(due)
  const receivable = item.kind === 'receivable'
  const money = (value: number) => formatMoney(value, item.currency)
  const [inviting, setInviting] = useState(false)
  const client = useQueryClient()
  const reject = useMutation({
    mutationFn: () => RejectPaidClaim(item.id),
    onSuccess: () => client.invalidateQueries({ queryKey: remindersKey }),
    onError: () => toast.error(t('couldntSave')),
  })
  const pause = useMutation({
    mutationFn: () => PauseReminder(item.id, !item.paused),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: remindersKey })
      toast.success(t(item.paused ? 'resumed' : 'pausedNow'))
    },
    onError: (error) =>
      toast.error(t(`errors.${reminderErrorReason(error) ?? 'save'}`)),
  })
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-3 p-3 sm:p-4">
      <div className="min-w-0 basis-full space-y-1 sm:flex-1 sm:basis-48">
        <p className="break-words font-medium">
          {item.category && (
            <span aria-hidden className="mr-2">
              {item.category.icon}
            </span>
          )}
          {item.title}
        </p>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <Badge
            variant="outline"
            className={cn(
              'border-0',
              days < 0
                ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                : days <= 1
                  ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                  : 'bg-muted text-foreground',
            )}
          >
            {days < 0
              ? t('overdue', { days: -days })
              : days === 0
                ? t('dueToday')
                : days === 1
                  ? t('dueTomorrow')
                  : t('dueInDays', { days })}
          </Badge>
          {item.paused && (
            <Badge variant="secondary" className="gap-1">
              <BellOff className="h-3 w-3" /> {t('paused')}
            </Badge>
          )}
          <span>{date}</span>
          {item.recurrence && (
            <span className="inline-flex items-center gap-1">
              <Repeat className="h-3 w-3" /> {t(item.recurrence)}
            </span>
          )}
          {item.paidAmount > 0 && (
            <span>
              {t('partial', {
                paid: money(item.paidAmount),
                amount: money(item.amount),
              })}
            </span>
          )}
        </div>
        {item.paidClaimed && (
          <div className="rounded-md bg-emerald-500/15 p-2 text-sm">
            <p>{t('paidClaim', { name: item.title })}</p>
            <Button
              variant="link"
              size="sm"
              className="h-auto min-h-8 p-0 text-xs"
              disabled={reject.isPending}
              onClick={() => reject.mutate()}
            >
              {t('notReceived')}
            </Button>
          </div>
        )}
        {receivable && allowed && (
          <Button
            variant="link"
            size="sm"
            className="h-auto min-h-8 whitespace-normal p-0 text-left text-xs"
            onClick={() => setInviting(true)}
          >
            <Mail className="mr-1.5 h-3.5 w-3.5 shrink-0" />
            {t(`invite.${item.invite ?? 'invited'}`)}
          </Button>
        )}
        {inviting && (
          <InviteDialog
            reminder={item}
            amount={money(item.remaining)}
            date={date}
            onClose={() => setInviting(false)}
          />
        )}
      </div>
      <p className="flex-1 font-semibold tabular-nums sm:flex-none">
        {money(item.remaining)}
      </p>
      <div className="flex items-center gap-1">
        {receivable && (
          <Button size="sm" variant="outline" asChild>
            <a
              href={whatsappLink(
                item.phone,
                t(days < 0 ? 'whatsappLate' : 'whatsappMessage', {
                  name: item.title,
                  amount: money(item.remaining),
                  date,
                }),
              )}
              target="_blank"
              rel="noopener noreferrer"
            >
              <MessageCircle className="mr-1 h-4 w-4" /> {t('message')}
            </a>
          </Button>
        )}
        <Button size="sm" onClick={onPay}>
          <Check className="mr-1 h-4 w-4" />
          {t(receivable ? 'received' : 'paid')}
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              size="icon"
              variant="ghost"
              aria-label={t('options', { title: item.title })}
            >
              <MoreVertical className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem disabled={!allowed} onSelect={onEdit}>
              <Pencil className="mr-2 h-4 w-4" /> {t('edit')}
            </DropdownMenuItem>
            <DropdownMenuItem
              disabled={pause.isPending || (item.paused && !allowed)}
              onSelect={() => pause.mutate()}
            >
              {item.paused ? (
                <BellRing className="mr-2 h-4 w-4" />
              ) : (
                <BellOff className="mr-2 h-4 w-4" />
              )}
              {t(item.paused ? 'resume' : 'pause')}
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={onDelete}>
              <Trash2 className="mr-2 h-4 w-4" /> {t('delete')}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </li>
  )
}
