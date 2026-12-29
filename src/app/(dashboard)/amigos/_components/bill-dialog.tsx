'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Check, Loader2, Plus, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'

import {
  CreateBill,
  GetExpenseToSplit,
} from '@/app/(dashboard)/_actions/social'
import { PersonAvatar } from '@/components/social/person-avatar'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useSocial, useSocialAction } from '@/hooks/use-social'
import { splitEqually } from '@/lib/bill-split'
import { formatMoney, localToday } from '@/lib/reminders'
import { cn } from '@/lib/utils'
import { MAX_BILL_PEOPLE, type BillInput } from '@/schema/social'

import { CentsInput } from '@/components/cents-input'

/** Divide uma conta nova ou um gasto já lançado (`splitId`). */
export function BillDialog({
  splitId,
  trigger,
}: {
  splitId?: string
  trigger: ReactNode
}) {
  const t = useTranslations('Social')
  const router = useRouter()
  const [open, setOpen] = useState(Boolean(splitId))
  useEffect(() => {
    if (splitId) setOpen(true)
  }, [splitId])
  const expense = useQuery({
    queryKey: ['social', 'expense', splitId],
    queryFn: () => GetExpenseToSplit(splitId!),
    enabled: Boolean(splitId) && open,
    // no meio do preenchimento, uma busca nova não pode mudar o formulário
    staleTime: Infinity,
    retry: false,
  })
  const change = (next: boolean) => {
    setOpen(next)
    // sem o pedido no endereço, recarregar não abre de novo
    if (!next && splitId) router.replace('/amigos', { scroll: false })
  }
  const blocked =
    splitId && !expense.isLoading
      ? !expense.data
        ? 'notFound'
        : expense.data.split
          ? 'alreadySplit'
          : null
      : null
  return (
    <Dialog open={open} onOpenChange={change}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-h-[92dvh] w-[95vw] max-w-lg overflow-y-auto">
        <DialogHeader className="flex-row items-center gap-4 space-y-0 pr-6 text-left">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/monny/passos/dividir.webp"
            alt=""
            width={640}
            height={480}
            className="h-auto w-28 shrink-0 rounded-xl"
          />
          <div className="space-y-1">
            <DialogTitle className="text-xl">{t('splitBill')}</DialogTitle>
            <DialogDescription>{t('splitText')}</DialogDescription>
          </div>
        </DialogHeader>
        {splitId && expense.isLoading ? (
          <Loader2
            aria-label={t('loading')}
            className="mx-auto my-8 size-6 animate-spin"
          />
        ) : blocked ? (
          <p role="alert" className="py-6 text-center text-sm">
            {t(`errors.${blocked}`)}
          </p>
        ) : (
          open && (
            <BillForm
              expense={expense.data ?? undefined}
              onDone={() => change(false)}
            />
          )
        )}
      </DialogContent>
    </Dialog>
  )
}

type Expense = NonNullable<Awaited<ReturnType<typeof GetExpenseToSplit>>>
type Guest = {
  key: string
  name: string
  friendId?: string
  imageUrl?: string | null
  /** Só usado quando cada parte tem um valor próprio. */
  cents: number
}

function BillForm({
  expense,
  onDone,
}: {
  expense?: Expense
  onDone: () => void
}) {
  const t = useTranslations('Social')
  const queryClient = useQueryClient()
  const { data } = useSocial()
  const currency = data?.currency ?? 'BRL'
  const money = (cents: number) => formatMoney(cents / 100, currency)
  const [title, setTitle] = useState(expense?.title ?? '')
  const [total, setTotal] = useState(expense?.totalCents ?? 0)
  const [date, setDate] = useState(expense?.date ?? localToday())
  const [guests, setGuests] = useState<Guest[]>([])
  const [name, setName] = useState('')
  const [equal, setEqual] = useState(true)
  const [withMe, setWithMe] = useState(true)
  const [record, setRecord] = useState(!expense)

  const parts = splitEqually(total, guests.length + (withMe ? 1 : 0) || 1)
  // o centavo que sobra fica primeiro com quem está dividindo
  const cents = guests.map((guest, index) =>
    equal ? parts[index + (withMe ? 1 : 0)] : guest.cents,
  )
  const mine = total - cents.reduce((sum, value) => sum + value, 0)
  const ready =
    title.trim() !== '' &&
    total > 0 &&
    date !== '' &&
    guests.length > 0 &&
    mine >= 0 &&
    cents.every((value) => value > 0)

  // dois toques seguidos chegam antes de o botão ser desligado
  const sending = useRef(false)
  const save = useSocialAction(
    (input: BillInput) => CreateBill(input),
    ({ recorded }) => {
      toast.success(t('billCreated'))
      if (recorded === false) toast.warning(t('notRecorded'))
      if (recorded)
        for (const key of ['transactions', 'overview', 'accounts'])
          void queryClient.invalidateQueries({ queryKey: [key] })
      onDone()
    },
  )
  const add = (guest: Omit<Guest, 'cents'>) => {
    if (guests.length < MAX_BILL_PEOPLE)
      setGuests([...guests, { ...guest, cents: 0 }])
  }
  const addName = () => {
    const clean = name.trim()
    if (!clean) return
    add({ key: `${clean}-${Date.now()}`, name: clean })
    setName('')
  }
  return (
    <form
      className="space-y-5"
      onSubmit={(event) => {
        event.preventDefault()
        if (!ready || sending.current) return
        sending.current = true
        save.mutate(
          {
            title,
            totalCents: total,
            date,
            record,
            transactionId: expense?.id,
            people: guests.map((guest, index) =>
              guest.friendId
                ? { friendId: guest.friendId, cents: cents[index] }
                : { name: guest.name, cents: cents[index] },
            ),
          },
          {
            onSettled: () => {
              sending.current = false
            },
          },
        )
      }}
    >
      <div className="space-y-2">
        <Label htmlFor="bill-title">{t('billTitle')}</Label>
        <Input
          id="bill-title"
          value={title}
          maxLength={80}
          placeholder={t('billTitlePlaceholder')}
          className="h-11"
          onChange={(event) => setTitle(event.target.value)}
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-2">
          <Label htmlFor="bill-total">{t('billTotal')}</Label>
          <CentsInput
            id="bill-total"
            cents={total}
            currency={currency}
            onCents={setTotal}
            readOnly={Boolean(expense)}
            className="h-11"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="bill-date">{t('billDate')}</Label>
          <Input
            id="bill-date"
            type="date"
            value={date}
            className="h-11"
            onChange={(event) => setDate(event.target.value)}
          />
        </div>
      </div>

      <fieldset className="space-y-3">
        <legend className="mb-2 text-sm font-medium">{t('withWhom')}</legend>
        {Boolean(data?.friends.length) && (
          <div className="flex flex-wrap gap-2">
            {data!.friends.map((friend) => {
              const chosen = guests.some(
                ({ friendId }) => friendId === friend.id,
              )
              return (
                <button
                  key={friend.id}
                  type="button"
                  aria-pressed={chosen}
                  onClick={() =>
                    chosen
                      ? setGuests(
                          guests.filter(
                            ({ friendId }) => friendId !== friend.id,
                          ),
                        )
                      : add({
                          key: friend.id,
                          friendId: friend.id,
                          name: friend.name,
                          imageUrl: friend.imageUrl,
                        })
                  }
                  className={cn(
                    'flex min-h-11 max-w-full items-center gap-2 rounded-full border py-1 pl-1 pr-3 text-sm transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring',
                    chosen && 'border-primary bg-primary/15',
                  )}
                >
                  <PersonAvatar {...friend} className="size-8" />
                  <span className="truncate">{friend.name}</span>
                  {chosen && <Check aria-hidden className="size-4 shrink-0" />}
                </button>
              )
            })}
          </div>
        )}
        <div className="flex gap-2">
          <Input
            value={name}
            maxLength={40}
            placeholder={t('otherName')}
            aria-label={t('otherName')}
            className="h-11"
            onChange={(event) => setName(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== 'Enter') return
              event.preventDefault()
              addName()
            }}
          />
          <Button
            type="button"
            variant="outline"
            className="h-11 gap-1"
            disabled={!name.trim()}
            onClick={addName}
          >
            <Plus aria-hidden className="size-4" /> {t('add')}
          </Button>
        </div>
      </fieldset>

      {guests.length > 0 && (
        <div className="space-y-3 rounded-xl border p-3">
          <div
            role="group"
            aria-label={t('howToSplit')}
            className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1"
          >
            {[true, false].map((option) => (
              <button
                key={String(option)}
                type="button"
                aria-pressed={equal === option}
                onClick={() => {
                  // começa do que já estava na tela
                  if (!option && equal)
                    setGuests(
                      guests.map((guest, index) => ({
                        ...guest,
                        cents: cents[index],
                      })),
                    )
                  setEqual(option)
                }}
                className={cn(
                  'min-h-10 rounded-md text-sm font-medium text-muted-foreground',
                  equal === option && 'bg-background text-foreground shadow-sm',
                )}
              >
                {t(option ? 'equalParts' : 'ownValues')}
              </button>
            ))}
          </div>
          <ul className="space-y-2">
            <li className="flex min-h-11 items-center gap-3 text-sm">
              <PersonAvatar
                name={data?.me.name ?? ''}
                imageUrl={data?.me.imageUrl}
                className="size-8"
              />
              <span className="flex-1">{t('you')}</span>
              <span
                className={cn(
                  'font-semibold tabular-nums',
                  mine < 0 && 'text-rose-500',
                )}
              >
                {money(mine)}
              </span>
              <span className="w-11" />
            </li>
            {guests.map((guest, index) => (
              <li key={guest.key} className="flex items-center gap-3 text-sm">
                <PersonAvatar
                  name={guest.name}
                  imageUrl={guest.imageUrl}
                  className="size-8"
                />
                <span className="min-w-0 flex-1 truncate">{guest.name}</span>
                {equal ? (
                  <span className="font-semibold tabular-nums">
                    {money(cents[index])}
                  </span>
                ) : (
                  <CentsInput
                    cents={guest.cents}
                    currency={currency}
                    aria-label={t('partOf', { name: guest.name })}
                    className="h-11 w-32 text-right"
                    onCents={(value) =>
                      setGuests(
                        guests.map((each) =>
                          each.key === guest.key
                            ? { ...each, cents: value }
                            : each,
                        ),
                      )
                    }
                  />
                )}
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-11 shrink-0"
                  aria-label={t('removeFromBill', { name: guest.name })}
                  onClick={() =>
                    setGuests(guests.filter(({ key }) => key !== guest.key))
                  }
                >
                  <X aria-hidden className="size-4" />
                </Button>
              </li>
            ))}
          </ul>
          {equal && (
            <label className="flex min-h-11 items-center gap-3 text-sm">
              <Checkbox
                checked={withMe}
                onCheckedChange={(value) => setWithMe(value === true)}
              />
              {t('includeMe')}
            </label>
          )}
          {mine < 0 && (
            <p role="alert" className="text-sm text-rose-500">
              {t('overTotal')}
            </p>
          )}
        </div>
      )}

      {!expense && (
        <label className="flex min-h-11 items-center gap-3 text-sm">
          <Checkbox
            checked={record}
            onCheckedChange={(value) => setRecord(value === true)}
          />
          <span>{t('recordTotal')}</span>
        </label>
      )}
      <Button
        type="submit"
        className="min-h-12 w-full gap-2"
        disabled={!ready || save.isPending}
      >
        {save.isPending && (
          <Loader2 aria-hidden className="size-4 animate-spin" />
        )}
        {t('splitBill')}
      </Button>
    </form>
  )
}
