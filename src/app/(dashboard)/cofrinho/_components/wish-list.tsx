'use client'

import { useEffect, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  BellOff,
  BellRing,
  Check,
  ExternalLink,
  FileText,
  Heart,
  Loader2,
  MoreVertical,
  Package,
  Pencil,
  PiggyBank,
  Plus,
  ReceiptText,
  ShieldCheck,
  ShieldX,
  Trash2,
  ShoppingBag,
  ScanLine,
  X,
} from 'lucide-react'
import { useFormatter, useTranslations } from 'next-intl'
import { toast } from 'sonner'

import { MonnyFace } from '@/components/monny'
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
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Progress } from '@/components/ui/progress'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { isReceiptPhoto, receiptPhotoAt } from '@/lib/receipt-photos'
import { formatMoney, localToday, parseDay } from '@/lib/reminders'
import { cn } from '@/lib/utils'
import { monthlySaving } from '@/lib/wishes'
import type { ProofKind, WishActionInput } from '@/schema/wish'

import { ApplyInvoice } from '../../_actions/direct-purchases'
import {
  AnswerWish,
  DeleteWish,
  DeleteWishProof,
  ListWishes,
  SaveForWish,
  type Wish,
} from '../../_actions/wishes'
import ReceiptScannerDialog, {
  type ScannedReceipt,
} from '../../_components/receipt-scanner-dialog'

import { BuyWishDialog } from './buy-wish-dialog'
import { EditPurchaseDialog } from './edit-purchase-dialog'
import { InstallmentPlanner } from './installment-planner'
import { PurchaseDialog } from './purchase-dialog'
import { PROOF_FILES, useProofUpload } from './use-proof-upload'
import { WishDialog } from './wish-dialog'

export const wishesKey = ['wishes'] as const
const TABS = ['wanted', 'bought', 'dropped'] as const
type Tab = (typeof TABS)[number]

function useDay() {
  const format = useFormatter()
  return (day: string) =>
    format.dateTime(parseDay(day), { dateStyle: 'medium', timeZone: 'UTC' })
}

/** O que a pessoa quer comprar, o que já comprou e o que deixou para lá. */
export function WishList() {
  const t = useTranslations('Wishes')
  const [tab, setTab] = useState<Tab>('wanted')
  const [adding, setAdding] = useState<'wish' | 'purchase' | null>(null)
  const section = useRef<HTMLElement>(null)
  const { data, isError, refetch } = useQuery({
    queryKey: wishesKey,
    queryFn: () => ListWishes(),
  })
  const ready = data !== undefined
  useEffect(() => {
    // o aviso abre direto aqui, mas a lista só ganha altura depois de carregar
    if (ready && window.location.hash === '#desejos')
      section.current?.scrollIntoView()
  }, [ready])

  return (
    <section
      ref={section}
      id="desejos"
      aria-labelledby="desejos-titulo"
      className="scroll-mt-20 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 flex-1 basis-56">
          <h2
            id="desejos-titulo"
            className="flex items-center gap-2 text-lg font-semibold"
          >
            <Heart aria-hidden className="size-5 text-primary" />
            {t('title')}
          </h2>
          <p className="text-sm text-muted-foreground">{t('description')}</p>
        </div>
        <div className="flex w-full flex-col gap-2 min-[380px]:flex-row sm:w-auto">
          <Button
            variant="outline"
            className="h-11 flex-1 gap-2 px-3"
            onClick={() => setAdding('wish')}
          >
            <Plus aria-hidden className="size-4 shrink-0" />
            {t('add')}
          </Button>
          <Button
            className="h-11 flex-1 gap-2 px-3"
            onClick={() => setAdding('purchase')}
          >
            <ShoppingBag aria-hidden className="size-4 shrink-0" />
            {t('register')}
          </Button>
        </div>
      </div>
      {isError ? (
        <div className="flex items-center justify-between gap-3 rounded-2xl border p-4 text-sm">
          {t('couldntLoad')}
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            {t('tryAgain')}
          </Button>
        </div>
      ) : !data ? (
        <Skeleton className="h-40 w-full rounded-2xl" />
      ) : (
        <Tabs value={tab} onValueChange={(next) => setTab(next as Tab)}>
          <TabsList className="h-11">
            {TABS.map((name) => (
              <TabsTrigger key={name} value={name} className="h-9">
                {t(`tab_${name}`)}
                <span className="ml-1.5 text-xs tabular-nums opacity-70">
                  {data.filter(({ status }) => status === name).length}
                </span>
              </TabsTrigger>
            ))}
          </TabsList>
          {TABS.map((name) => {
            const wishes = data.filter(({ status }) => status === name)
            return (
              <TabsContent key={name} value={name} className="mt-4">
                {wishes.length ? (
                  <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                    {wishes.map((wish) => (
                      <WishCard
                        key={wish.id}
                        wish={wish}
                        onBought={() => setTab('bought')}
                      />
                    ))}
                  </ul>
                ) : (
                  <p className="rounded-2xl border border-dashed p-6 text-center text-sm text-muted-foreground">
                    {t(`empty_${name}`)}
                  </p>
                )}
              </TabsContent>
            )
          })}
        </Tabs>
      )}
      {adding === 'wish' && <WishDialog onClose={() => setAdding(null)} />}
      {adding === 'purchase' && (
        <PurchaseDialog
          onClose={() => setAdding(null)}
          onSaved={() => {
            setAdding(null)
            setTab('bought')
          }}
        />
      )}
    </section>
  )
}

function WishCard({ wish, onBought }: { wish: Wish; onBought: () => void }) {
  const t = useTranslations('Wishes')
  const client = useQueryClient()
  const [open, setOpen] = useState<'edit' | 'buy' | 'delete' | null>(null)
  const refresh = () => client.invalidateQueries({ queryKey: wishesKey })
  const failed = () => {
    toast.error(t('failed'))
    return refresh()
  }
  const answer = useMutation({
    mutationFn: (action: WishActionInput['action']) =>
      AnswerWish({ id: wish.id, action }),
    onSuccess: async (_, action) => {
      if (action !== 'keep') toast.success(t(`done_${action}`))
      await refresh()
    },
    onError: failed,
  })
  const remove = useMutation({
    mutationFn: () => DeleteWish(wish.id),
    onSuccess: refresh,
    onError: failed,
  })
  const busy = answer.isPending || remove.isPending
  const wanted = wish.status === 'wanted'

  return (
    <li
      className={cn(
        'flex min-w-0 flex-col gap-3 rounded-2xl border bg-card/80 p-4 text-sm shadow-sm',
        wish.asking && 'border-primary/60',
      )}
    >
      <div className="flex gap-3">
        <WishPhoto url={wish.imageUrl} />
        <div className="min-w-0 flex-1">
          <p className="line-clamp-3 break-words font-semibold leading-snug">
            {wish.title}
          </p>
          <p className="mt-1 text-lg font-bold tabular-nums">
            {formatMoney(wish.price, wish.currency)}
          </p>
          {wish.merchant && (
            <p className="truncate text-xs text-muted-foreground">
              {wish.merchant}
            </p>
          )}
          {wish.description && (
            <p className="mt-1 line-clamp-3 whitespace-pre-line break-words text-xs text-muted-foreground">
              {wish.description}
            </p>
          )}
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="-mr-2 -mt-2 size-11 shrink-0"
              aria-label={t('options', { title: wish.title })}
            >
              <MoreVertical aria-hidden className="size-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {wish.productUrl && (
              <DropdownMenuItem asChild>
                <a
                  href={wish.productUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <ExternalLink aria-hidden className="mr-2 size-4" />
                  {t('seeAtStore')}
                </a>
              </DropdownMenuItem>
            )}
            {wanted && (
              <>
                <DropdownMenuItem onSelect={() => setOpen('edit')}>
                  <Pencil aria-hidden className="mr-2 size-4" />
                  {t('edit')}
                </DropdownMenuItem>
                <DropdownMenuItem
                  onSelect={() =>
                    answer.mutate(wish.remind ? 'mute' : 'unmute')
                  }
                >
                  {wish.remind ? (
                    <BellOff aria-hidden className="mr-2 size-4" />
                  ) : (
                    <BellRing aria-hidden className="mr-2 size-4" />
                  )}
                  {t(wish.remind ? 'mute' : 'unmute')}
                </DropdownMenuItem>
              </>
            )}
            {wish.status === 'bought' && (
              <DropdownMenuItem onSelect={() => setOpen('edit')}>
                <Pencil aria-hidden className="mr-2 size-4" />
                {t('editPurchase')}
              </DropdownMenuItem>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className="text-rose-500 focus:text-rose-500"
              onSelect={() => setOpen('delete')}
            >
              <Trash2 aria-hidden className="mr-2 size-4" />
              {t('delete')}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {wanted && <Plan wish={wish} />}
      {wanted && wish.asking && (
        <div className="space-y-2 rounded-xl bg-primary/10 p-3">
          <p className="flex items-start gap-2 font-medium">
            <MonnyFace className="size-6 shrink-0" />
            {t('question')}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={busy}
              onClick={() => answer.mutate('keep')}
            >
              {t('stillWant')}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              disabled={busy}
              onClick={() => answer.mutate('mute')}
            >
              {t('mute')}
            </Button>
          </div>
        </div>
      )}
      {wanted && (
        <div className="mt-auto grid grid-cols-2 gap-2">
          <Button
            variant="outline"
            className="h-11"
            disabled={busy}
            onClick={() => answer.mutate('drop')}
          >
            <X aria-hidden className="mr-1.5 size-4" />
            {t('drop')}
          </Button>
          <Button
            className="h-11"
            disabled={busy}
            onClick={() => setOpen('buy')}
          >
            <Check aria-hidden className="mr-1.5 size-4" />
            {t('buy')}
          </Button>
        </div>
      )}
      {wish.status === 'bought' && <Proofs wish={wish} />}
      {wish.status === 'dropped' && (
        <Button
          variant="outline"
          className="mt-auto h-11"
          disabled={busy}
          onClick={() => answer.mutate('restore')}
        >
          {t('restore')}
        </Button>
      )}

      {open === 'edit' &&
        (wanted ? (
          <WishDialog wish={wish} onClose={() => setOpen(null)} />
        ) : (
          <EditPurchaseDialog wish={wish} onClose={() => setOpen(null)} />
        ))}
      {open === 'buy' && (
        <BuyWishDialog
          wish={wish}
          onClose={() => setOpen(null)}
          onBought={() => {
            setOpen(null)
            onBought()
          }}
        />
      )}
      <AlertDialog
        open={open === 'delete'}
        onOpenChange={(next) => !next && setOpen(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t('deleteTitle', { title: wish.title })}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t(wish.status === 'bought' ? 'deleteBought' : 'deleteWanted')}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('cancel')}</AlertDialogCancel>
            <AlertDialogAction
              className="bg-rose-600 text-white hover:bg-rose-700"
              onClick={() => remove.mutate()}
            >
              {t('delete')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </li>
  )
}

function WishPhoto({ url }: { url: string | null }) {
  const [broken, setBroken] = useState(false)
  return url && !broken ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={isReceiptPhoto(url) ? receiptPhotoAt(url, 300) : url}
      alt=""
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setBroken(true)}
      className="size-20 shrink-0 rounded-xl bg-white object-contain p-1"
    />
  ) : (
    <span className="grid size-20 shrink-0 place-items-center rounded-xl bg-muted text-muted-foreground/60">
      <Package aria-hidden className="size-8" strokeWidth={1.25} />
    </span>
  )
}

/** Quando ela quer comprar e quanto já juntou. */
function Plan({ wish }: { wish: Wish }) {
  const t = useTranslations('Wishes')
  const day = useDay()
  const client = useQueryClient()
  const save = useMutation({
    mutationFn: () => SaveForWish(wish.id),
    onSuccess: async () => {
      toast.success(t('goalCreated'))
      await Promise.all([
        client.invalidateQueries({ queryKey: wishesKey }),
        client.invalidateQueries({ queryKey: ['savings-goals'] }),
      ])
    },
    onError: () => toast.error(t('failed')),
  })
  const money = (value: number) => formatMoney(value, wish.currency)
  const perMonth =
    wish.wantedAt && monthlySaving(wish.price, wish.wantedAt, localToday())
  return (
    <div className="space-y-2">
      <p className="text-xs text-muted-foreground">
        {wish.wantedAt
          ? t('wantedBy', { date: day(wish.wantedAt) })
          : t('time_someday')}
        {perMonth && !wish.goal
          ? ` · ${t('perMonth', { amount: money(perMonth) })}`
          : ''}
        {!wish.remind && ` · ${t('muted')}`}
      </p>
      {wish.goal ? (
        <div className="space-y-1">
          <Progress
            value={Math.min(100, (wish.goal.saved / wish.goal.target) * 100)}
            className="h-2"
          />
          <p className="text-xs text-muted-foreground">
            {t('savedOf', {
              saved: money(wish.goal.saved),
              target: money(wish.goal.target),
            })}
            {!wish.goal.isCompleted &&
              wish.goal.monthlyNeeded &&
              ` · ${t('perMonth', { amount: money(wish.goal.monthlyNeeded) })}`}
          </p>
        </div>
      ) : (
        <Button
          variant="outline"
          size="sm"
          className="gap-2"
          disabled={save.isPending}
          onClick={() => save.mutate()}
        >
          {save.isPending ? (
            <Loader2 aria-hidden className="size-4 animate-spin" />
          ) : (
            <PiggyBank aria-hidden className="size-4" />
          )}
          {t('saveMoney')}
        </Button>
      )}
      {!wish.goal?.isCompleted && (
        <InstallmentPlanner
          remaining={wish.goal?.remaining ?? wish.price}
          currency={wish.currency}
          months={wish.goal?.monthsLeft ?? null}
          onApply={async (day) => {
            await SaveForWish(wish.id, day)
            await Promise.all([
              client.invalidateQueries({ queryKey: wishesKey }),
              client.invalidateQueries({ queryKey: ['savings-goals'] }),
            ])
          }}
        />
      )}
    </div>
  )
}

/** Garantia, nota fiscal e recibo de um produto comprado. */
function Proofs({ wish }: { wish: Wish }) {
  const t = useTranslations('Wishes')
  const upload = useProofUpload()
  const day = useDay()
  const client = useQueryClient()
  const fileRef = useRef<HTMLInputElement>(null)
  const kind = useRef<ProofKind>('invoice')
  const refresh = () => client.invalidateQueries({ queryKey: wishesKey })
  const add = useMutation({
    mutationFn: (file: File) => upload(wish.id, kind.current, file),
    onSuccess: () => {
      toast.success(t('proofSaved'))
      return refresh()
    },
    onError: () => {
      toast.error(t('proofFailed'))
      return refresh()
    },
  })
  const read = useMutation({
    mutationFn: ({ url, cnpj, merchant, items }: ScannedReceipt) =>
      ApplyInvoice({
        id: wish.id,
        url,
        cnpj,
        merchant: merchant.trim().slice(0, 180),
        items,
      }),
    onSuccess: async ({ priced }) => {
      toast.success(t(priced ? 'invoicePriced' : 'invoiceKept'))
      // a cotação da empresa e o lançamento também mudaram
      await client.invalidateQueries()
    },
    onError: () => toast.error(t('failed')),
  })
  const remove = useMutation({
    mutationFn: (id: string) => DeleteWishProof(id),
    onSuccess: refresh,
    onError: () => toast.error(t('failed')),
  })
  const pick = (next: ProofKind) => {
    kind.current = next
    fileRef.current?.click()
  }
  const valid = wish.warrantyUntil && wish.warrantyUntil >= localToday()
  return (
    <div className="mt-auto space-y-3">
      <div className="space-y-1 text-xs text-muted-foreground">
        {wish.boughtAt && <p>{t('boughtOn', { date: day(wish.boughtAt) })}</p>}
        <p
          className={cn(
            'flex items-center gap-1.5',
            valid && 'text-emerald-700 dark:text-emerald-300',
          )}
        >
          {valid ? (
            <ShieldCheck aria-hidden className="size-4 shrink-0" />
          ) : (
            <ShieldX aria-hidden className="size-4 shrink-0" />
          )}
          {!wish.warrantyUntil
            ? t('noWarranty')
            : t(valid ? 'warrantyUntil' : 'warrantyEnded', {
                date: day(wish.warrantyUntil),
              })}
        </p>
      </div>
      {wish.proofs.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {wish.proofs.map((proof) => (
            <li key={proof.id} className="relative">
              <a
                href={receiptPhotoAt(proof.url, 2000)}
                target="_blank"
                rel="noopener noreferrer"
                className="block w-24 overflow-hidden rounded-xl border focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={receiptPhotoAt(proof.url, 300)}
                  alt={t('proofAlt', { title: wish.title })}
                  loading="lazy"
                  className="h-24 w-full bg-muted object-cover object-top"
                />
                <span className="block truncate px-2 py-1 text-center text-xs">
                  {t(proof.kind)}
                </span>
              </a>
              <button
                type="button"
                aria-label={t('removeProof', { kind: t(proof.kind) })}
                disabled={remove.isPending}
                onClick={() => remove.mutate(proof.id)}
                className="absolute right-0 top-0 p-1.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"
              >
                <span className="block rounded-full bg-neutral-700 p-1 text-white">
                  <X aria-hidden className="size-3.5" />
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <input
        ref={fileRef}
        type="file"
        accept={PROOF_FILES}
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0]
          if (file) add.mutate(file)
          event.target.value = ''
        }}
      />
      <div className="grid grid-cols-2 gap-2">
        {(['invoice', 'receipt'] as const).map((name) => {
          const Icon = name === 'invoice' ? FileText : ReceiptText
          return (
            <Button
              key={name}
              variant="outline"
              className="h-11 gap-1.5 px-2"
              disabled={add.isPending}
              onClick={() => pick(name)}
            >
              {add.isPending && kind.current === name ? (
                <Loader2 aria-hidden className="size-4 animate-spin" />
              ) : (
                <Icon aria-hidden className="size-4" />
              )}
              {t(`add_${name}`)}
            </Button>
          )
        })}
      </div>
      {wish.recorded && !wish.cnpj && (
        <ReceiptScannerDialog
          onApply={(receipt) => read.mutate(receipt)}
          trigger={
            <Button
              variant="ghost"
              className="h-auto min-h-11 w-full gap-1.5 whitespace-normal px-2 text-xs"
              disabled={read.isPending}
            >
              {read.isPending ? (
                <Loader2 aria-hidden className="size-4 shrink-0 animate-spin" />
              ) : (
                <ScanLine aria-hidden className="size-4 shrink-0" />
              )}
              {t('readForPrice')}
            </Button>
          }
        />
      )}
    </div>
  )
}
