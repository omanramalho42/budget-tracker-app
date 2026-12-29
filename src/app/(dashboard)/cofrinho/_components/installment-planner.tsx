'use client'

import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { CalendarRange, Loader2, Minus, Plus } from 'lucide-react'
import { useFormatter, useTranslations } from 'next-intl'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  installmentsFor,
  MAX_INSTALLMENTS,
  planInstallments,
} from '@/lib/installments'
import { formatMoney, localToday, parseDay } from '@/lib/reminders'

const PRESETS = [3, 6, 10, 12, 24]

/** Escolhe um número de vezes, com atalhos para os mais comuns. */
export function TimesField({
  value,
  onChange,
  label,
  unit = 'times',
}: {
  value: number
  onChange: (value: number) => void
  label: string
  unit?: 'times' | 'months'
}) {
  const t = useTranslations('Installments')
  const set = (next: number) =>
    onChange(Math.min(MAX_INSTALLMENTS, Math.max(1, next)))
  return (
    <div role="group" aria-label={label} className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="size-11 shrink-0"
          aria-label={t('less')}
          disabled={value <= 1}
          onClick={() => set(value - 1)}
        >
          <Minus aria-hidden className="size-4" />
        </Button>
        <p
          aria-live="polite"
          className="text-center text-2xl font-bold tabular-nums"
        >
          {t(unit, { count: value })}
        </p>
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="size-11 shrink-0"
          aria-label={t('more')}
          disabled={value >= MAX_INSTALLMENTS}
          onClick={() => set(value + 1)}
        >
          <Plus aria-hidden className="size-4" />
        </Button>
      </div>
      <div className="grid grid-cols-5 gap-2">
        {PRESETS.map((preset) => (
          <Button
            key={preset}
            type="button"
            variant={preset === value ? 'default' : 'outline'}
            aria-pressed={preset === value}
            className="h-11 px-0"
            onClick={() => set(preset)}
          >
            {unit === 'times' ? `${preset}x` : preset}
          </Button>
        ))}
      </div>
    </div>
  )
}

/** Quanto guardar por mês para juntar o que falta, e até quando. */
export function InstallmentPlanner({
  remaining,
  currency,
  months,
  onApply,
}: {
  remaining: number
  currency: string
  /** Prazo atual, em meses. */
  months: number | null
  onApply: (day: string) => Promise<unknown>
}) {
  const t = useTranslations('Installments')
  const format = useFormatter()
  const [open, setOpen] = useState(false)
  const [mode, setMode] = useState<'times' | 'amount'>('times')
  const [times, setTimes] = useState(12)
  const [cents, setCents] = useState(0)
  const money = (value: number) => formatMoney(value, currency)

  const count =
    mode === 'times' ? times : installmentsFor(remaining, cents / 100)
  const plan = count ? planInstallments(remaining, count, localToday()) : null

  const apply = useMutation({
    mutationFn: (day: string) => onApply(day),
    onSuccess: () => {
      toast.success(t('applied'))
      setOpen(false)
    },
    onError: () => toast.error(t('failed')),
  })

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (next) setTimes(months && months > 0 ? months : 12)
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline" className="h-11 w-full gap-2">
          <CalendarRange aria-hidden className="size-4" />
          {t('open')}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-2xl">
        <DialogHeader className="text-left">
          <DialogTitle>{t('title')}</DialogTitle>
          <DialogDescription>
            {t('description', { amount: money(remaining) })}
          </DialogDescription>
        </DialogHeader>
        <Tabs
          value={mode}
          onValueChange={(value) => setMode(value as typeof mode)}
        >
          <TabsList className="grid h-11 w-full grid-cols-2">
            <TabsTrigger value="times" className="h-9">
              {t('byTimes')}
            </TabsTrigger>
            <TabsTrigger value="amount" className="h-9">
              {t('byAmount')}
            </TabsTrigger>
          </TabsList>
        </Tabs>
        {mode === 'times' ? (
          <TimesField value={times} onChange={setTimes} label={t('byTimes')} />
        ) : (
          <div className="space-y-2">
            <Label htmlFor="installment-amount">{t('canSave')}</Label>
            <Input
              id="installment-amount"
              inputMode="numeric"
              autoComplete="off"
              className="h-14 text-center text-2xl font-bold md:text-2xl"
              value={cents ? money(cents / 100) : ''}
              placeholder={money(0)}
              onChange={(event) =>
                setCents(
                  Number(event.target.value.replace(/\D/g, '').slice(0, 11)),
                )
              }
            />
          </div>
        )}
        <div aria-live="polite" className="rounded-xl bg-muted p-4 text-sm">
          {plan ? (
            <>
              <p className="text-lg font-bold tabular-nums">
                {t('result', {
                  count: plan.count,
                  amount: money(plan.monthly),
                })}
              </p>
              <p className="mt-1 text-muted-foreground">
                {t('weekly', { amount: money(plan.weekly) })}
              </p>
              <p className="text-muted-foreground">
                {t('until', {
                  date: format.dateTime(parseDay(plan.endDay), {
                    month: 'long',
                    year: 'numeric',
                    timeZone: 'UTC',
                  }),
                })}
              </p>
            </>
          ) : (
            <p className="text-muted-foreground">
              {t(cents ? 'tooLong' : 'typeAmount', { max: MAX_INSTALLMENTS })}
            </p>
          )}
        </div>
        <p className="text-xs text-muted-foreground">{t('noInterest')}</p>
        <DialogFooter>
          <Button
            className="h-11"
            disabled={!plan || apply.isPending}
            onClick={() => plan && apply.mutate(plan.endDay)}
          >
            {apply.isPending && (
              <Loader2 aria-hidden className="mr-2 size-4 animate-spin" />
            )}
            {t('apply')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
