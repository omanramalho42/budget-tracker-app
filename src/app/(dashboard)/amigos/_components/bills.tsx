'use client'

import { useMemo, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import {
  ArrowDownLeft,
  ArrowUpRight,
  BellRing,
  Loader2,
  Share2,
  Trash2,
  Undo2,
} from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import { toast } from 'sonner'

import {
  ChangeShare,
  DeleteBill,
  RemindShare,
} from '@/app/(dashboard)/_actions/social'
import { PersonAvatar } from '@/components/social/person-avatar'
import { ShareLink } from '@/components/social/share-link'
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
import { Card } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useSocialAction } from '@/hooks/use-social'
import { isOpen, openTotals, type ShareStatus } from '@/lib/bill-split'
import { formatMoney } from '@/lib/reminders'
import type { ShareAction, SocialOverview } from '@/lib/social'
import { cn } from '@/lib/utils'

type Bill = SocialOverview['bills'][number]
type Share = Bill['shares'][number]

/** Quantas contas já resolvidas aparecem antes de "ver mais". */
const DONE_SHOWN = 3

export function Bills({ data }: { data: SocialOverview }) {
  const t = useTranslations('Social')
  const { bills, me, currency } = data
  const [all, setAll] = useState(false)
  const { receive, pay } = useMemo(
    () => openTotals(bills, me.id),
    [bills, me.id],
  )
  const pending = (bill: Bill) =>
    bill.shares.some(
      (share) =>
        isOpen(share.status) && (bill.mine || share.personId === me.id),
    )
  const open = bills.filter(pending)
  const done = bills.filter((bill) => !pending(bill))
  const sum = (totals: Map<string, number>) =>
    Array.from(totals.size ? totals : new Map([[currency, 0]]))
      .map(([code, cents]) => formatMoney(cents / 100, code))
      .join(' + ')
  return (
    <section
      data-tour="friends-bills"
      aria-labelledby="bills-title"
      className="min-w-0 space-y-4"
    >
      <h2 id="bills-title" className="text-lg font-semibold">
        {t('billsTitle')}
      </h2>
      <dl className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl border bg-card/80 p-4">
          <dt className="flex items-center gap-1.5 text-sm text-muted-foreground">
            <ArrowDownLeft aria-hidden className="size-4 text-emerald-500" />
            {t('toReceive')}
          </dt>
          <dd className="mt-1 break-words text-xl font-bold tabular-nums">
            {sum(receive)}
          </dd>
        </div>
        <div className="rounded-2xl border bg-card/80 p-4">
          <dt className="flex items-center gap-1.5 text-sm text-muted-foreground">
            <ArrowUpRight aria-hidden className="size-4 text-orange-400" />
            {t('toPay')}
          </dt>
          <dd className="mt-1 break-words text-xl font-bold tabular-nums">
            {sum(pay)}
          </dd>
        </div>
      </dl>
      {!bills.length && (
        <Card className="flex flex-col items-center gap-3 rounded-2xl p-6 text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/monny/passos/dividir.webp"
            alt=""
            width={640}
            height={480}
            className="h-auto w-56 rounded-xl"
          />
          <p className="font-medium">{t('noBills')}</p>
          <p className="max-w-sm text-sm text-muted-foreground">
            {t('noBillsText')}
          </p>
        </Card>
      )}
      {open.map((bill) => (
        <BillCard key={bill.id} bill={bill} me={me.id} />
      ))}
      {done.length > 0 && (
        <>
          <h3 className="pt-2 text-sm font-medium text-muted-foreground">
            {t('resolved')}
          </h3>
          {(all ? done : done.slice(0, DONE_SHOWN)).map((bill) => (
            <BillCard key={bill.id} bill={bill} me={me.id} />
          ))}
          {!all && done.length > DONE_SHOWN && (
            <Button
              variant="ghost"
              className="min-h-11 w-full"
              onClick={() => setAll(true)}
            >
              {t('showMore', { count: done.length - DONE_SHOWN })}
            </Button>
          )}
        </>
      )}
    </section>
  )
}

const TONES: Record<ShareStatus, string> = {
  pending: 'bg-orange-500/15 text-orange-600 dark:text-orange-400',
  claimed: 'bg-sky-500/15 text-sky-600 dark:text-sky-400',
  settled: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400',
  declined: 'bg-rose-500/15 text-rose-600 dark:text-rose-400',
}

function BillCard({ bill, me }: { bill: Bill; me: string }) {
  const t = useTranslations('Social')
  const locale = useLocale()
  const queryClient = useQueryClient()
  const money = (cents: number) => formatMoney(cents / 100, bill.currency)
  const [confirming, setConfirming] = useState<{
    share: Share
    action: 'claim' | 'settle'
  } | null>(null)
  const [sharing, setSharing] = useState<Share | null>(null)
  const [deleting, setDeleting] = useState(false)
  const change = useSocialAction(
    (input: { id: string; action: ShareAction; record?: boolean }) =>
      ChangeShare(input.id, input.action, input.record),
    ({ recorded }, { action }) => {
      toast.success(t(`done.${action}`))
      if (recorded === false) toast.warning(t('notRecorded'))
      if (recorded)
        for (const key of ['transactions', 'overview', 'accounts'])
          void queryClient.invalidateQueries({ queryKey: [key] })
      setConfirming(null)
    },
  )
  const remind = useSocialAction(
    (id: string) => RemindShare(id),
    () => toast.success(t('reminded')),
  )
  const remove = useSocialAction(
    (id: string) => DeleteBill(id),
    () => toast.success(t('billDeleted')),
  )
  const busy = change.isPending || remind.isPending || remove.isPending
  // quem não pagou a conta vê só a própria parte
  const shares = bill.mine
    ? bill.shares
    : bill.shares.filter(({ personId }) => personId === me)
  const mine =
    bill.totalCents - bill.shares.reduce((sum, { cents }) => sum + cents, 0)

  return (
    <Card className="space-y-4 rounded-2xl border-border/70 bg-card/80 p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h3 className="break-words font-semibold">{bill.title}</h3>
          <p className="text-sm text-muted-foreground">
            {new Date(`${bill.date}T00:00:00Z`).toLocaleDateString(locale, {
              timeZone: 'UTC',
              day: '2-digit',
              month: 'short',
            })}{' '}
            ·{' '}
            {bill.mine ? t('youPaid') : t('paidBy', { name: bill.owner.name })}{' '}
            {money(bill.totalCents)}
          </p>
        </div>
        {bill.mine && (
          <Button
            variant="ghost"
            size="icon"
            className="-mr-2 -mt-2 size-11 text-muted-foreground"
            aria-label={t('deleteBill', { title: bill.title })}
            disabled={busy}
            onClick={() => setDeleting(true)}
          >
            <Trash2 aria-hidden className="size-4" />
          </Button>
        )}
      </div>
      <ul className="divide-y rounded-xl border">
        {bill.mine && mine > 0 && (
          <li className="flex min-h-12 items-center gap-3 px-3 text-sm">
            <span className="flex-1">{t('you')}</span>
            <span className="font-semibold tabular-nums">{money(mine)}</span>
          </li>
        )}
        {shares.map((share) => {
          const status = share.status as ShareStatus
          return (
            <li key={share.id} className="space-y-3 p-3 text-sm">
              <div className="flex items-center gap-3">
                <PersonAvatar
                  name={share.name}
                  imageUrl={share.imageUrl}
                  className="size-8"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">
                    {bill.mine ? share.name : t('yourPart')}
                  </p>
                  <Badge
                    variant="outline"
                    className={cn('mt-0.5 border-0', TONES[status])}
                  >
                    {t(`status.${status}`)}
                  </Badge>
                </div>
                <span className="font-semibold tabular-nums">
                  {money(share.cents)}
                </span>
              </div>
              {bill.mine ? (
                <div className="flex flex-wrap gap-2">
                  {isOpen(status) && (
                    <Button
                      size="sm"
                      className="min-h-10"
                      disabled={busy}
                      onClick={() => setConfirming({ share, action: 'settle' })}
                    >
                      {t('received')}
                    </Button>
                  )}
                  {status === 'claimed' && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="min-h-10"
                      disabled={busy}
                      onClick={() =>
                        change.mutate({ id: share.id, action: 'reopen' })
                      }
                    >
                      {t('notReceived')}
                    </Button>
                  )}
                  {status === 'pending' &&
                    (share.personId ? (
                      <Button
                        size="sm"
                        variant="outline"
                        className="min-h-10 gap-1.5"
                        disabled={busy}
                        onClick={() => remind.mutate(share.id)}
                      >
                        <BellRing aria-hidden className="size-4" />
                        {t('remind')}
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        variant="outline"
                        className="min-h-10 gap-1.5"
                        onClick={() => setSharing(share)}
                      >
                        <Share2 aria-hidden className="size-4" />
                        {t('sendLink')}
                      </Button>
                    ))}
                  {(status === 'settled' || status === 'declined') && (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="min-h-10 gap-1.5 text-muted-foreground"
                      disabled={busy}
                      onClick={() =>
                        change.mutate({ id: share.id, action: 'reopen' })
                      }
                    >
                      <Undo2 aria-hidden className="size-4" />
                      {t(status === 'settled' ? 'undo' : 'chargeAgain')}
                    </Button>
                  )}
                </div>
              ) : (
                status === 'pending' && (
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      className="min-h-10"
                      disabled={busy}
                      onClick={() => setConfirming({ share, action: 'claim' })}
                    >
                      {t('iPaid')}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="min-h-10"
                      disabled={busy}
                      onClick={() =>
                        change.mutate({ id: share.id, action: 'decline' })
                      }
                    >
                      {t('notMine')}
                    </Button>
                  </div>
                )
              )}
            </li>
          )
        })}
      </ul>

      {confirming && (
        <ConfirmShare
          title={t(`confirm.${confirming.action}`, {
            name: bill.mine ? confirming.share.name : bill.owner.name,
            amount: money(confirming.share.cents),
          })}
          text={t(`confirm.${confirming.action}Text`)}
          recordLabel={
            (
              confirming.action === 'claim'
                ? confirming.share.expenseRecorded
                : confirming.share.incomeRecorded
            )
              ? null
              : t(
                  confirming.action === 'claim'
                    ? 'recordExpense'
                    : 'recordIncome',
                )
          }
          pending={change.isPending}
          onClose={() => setConfirming(null)}
          onConfirm={(record) =>
            change.mutate({
              id: confirming.share.id,
              action: confirming.action,
              record,
            })
          }
        />
      )}
      <Dialog
        open={sharing !== null}
        onOpenChange={(open) => !open && setSharing(null)}
      >
        <DialogContent className="w-[95vw] max-w-md">
          <DialogHeader>
            <DialogTitle>
              {t('billLinkTitle', { name: sharing?.name ?? '' })}
            </DialogTitle>
            <DialogDescription>{t('billLinkText')}</DialogDescription>
          </DialogHeader>
          {sharing && (
            <ShareLink
              invite={{ kind: 'bill', shareId: sharing.id }}
              message={(link) =>
                t('billLinkMessage', {
                  name: sharing.name,
                  title: bill.title,
                  amount: money(sharing.cents),
                  link,
                })
              }
            />
          )}
        </DialogContent>
      </Dialog>
      <AlertDialog open={deleting} onOpenChange={setDeleting}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t('deleteBillTitle', { title: bill.title })}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t('deleteBillText')}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('cancel')}</AlertDialogCancel>
            <AlertDialogAction
              className="bg-rose-600 text-white hover:bg-rose-700"
              onClick={() => remove.mutate(bill.id)}
            >
              {t('remove')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  )
}

/** Confirma o pagamento e oferece lançar o valor nas transações. */
function ConfirmShare({
  title,
  text,
  recordLabel,
  pending,
  onClose,
  onConfirm,
}: {
  title: string
  text: string
  /** null: já foi lançado antes. */
  recordLabel: string | null
  pending: boolean
  onClose: () => void
  onConfirm: (record: boolean) => void
}) {
  const t = useTranslations('Social')
  const [record, setRecord] = useState(true)
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="w-[95vw] max-w-md">
        <DialogHeader>
          <DialogTitle className="text-balance">{title}</DialogTitle>
          <DialogDescription>{text}</DialogDescription>
        </DialogHeader>
        {recordLabel && (
          <label className="flex min-h-11 items-center gap-3 text-sm">
            <Checkbox
              checked={record}
              onCheckedChange={(value) => setRecord(value === true)}
            />
            {recordLabel}
          </label>
        )}
        <Button
          className="min-h-12 w-full gap-2"
          disabled={pending}
          onClick={() => onConfirm(Boolean(recordLabel) && record)}
        >
          {pending && <Loader2 aria-hidden className="size-4 animate-spin" />}
          {t('confirmButton')}
        </Button>
      </DialogContent>
    </Dialog>
  )
}
