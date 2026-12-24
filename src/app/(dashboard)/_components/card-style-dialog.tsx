'use client'

import React, { useState } from 'react'

import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Check, Crown, Loader2, Palette } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { toast } from 'sonner'

import type { GetAccountsResponseType } from '@/app/api/accounts/route'
import { CreditCardVisual } from '@/components/credit-card-visual'
import { useSubscriberGate } from '@/components/plans/plans-dialog'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  CARD_STYLES,
  cardLook,
  isCardArt,
  type CardStyle,
} from '@/lib/card-styles'
import { GetFormatterForCurrency } from '@/lib/helpers'
import { usePlanErrorToast } from '@/lib/use-plan-error'
import { cn } from '@/lib/utils'
import { CARD_COLORS } from '@/schema/account'

import { UpdateCardStyle } from '../_actions/accounts'

type CardAccount = GetAccountsResponseType[number]

const focus =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500'

/** Escolha do visual de um cartão ou banco, só para assinantes. */
export default function CardStyleDialog({ card }: { card: CardAccount }) {
  const t = useTranslations('CardStyleDialog')
  const allowed = useSubscriberGate()
  const planErrorToast = usePlanErrorToast()
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [checking, setChecking] = useState(false)
  const [style, setStyle] = useState<CardStyle | null>(null)
  const [color, setColor] = useState(card.color)

  const start = async () => {
    setChecking(true)
    const canOpen = await allowed()
    setChecking(false)
    if (!canOpen) return
    setStyle(CARD_STYLES.find((name) => name === card.cardStyle) ?? null)
    setColor(card.color)
    setOpen(true)
  }

  const { mutate, isPending } = useMutation({
    mutationFn: () => UpdateCardStyle({ id: card.id, cardStyle: style, color }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['accounts'] })
      toast.success(t('saved'))
      setOpen(false)
    },
    onError: (error) => planErrorToast(error, t('failed')),
  })

  const formatter = GetFormatterForCurrency(card.currency)
  const customColor = !CARD_COLORS.some((option) => option === color)

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        className="w-full gap-2"
        disabled={checking}
        onClick={start}
      >
        {checking ? (
          <Loader2 aria-hidden className="h-4 w-4 animate-spin" />
        ) : (
          <Palette aria-hidden className="h-4 w-4" />
        )}
        {t('customize')}
        <span className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-2 py-0.5 text-[11px] font-semibold text-amber-950">
          <Crown aria-hidden className="h-3 w-3" />
          {t('premium')}
        </span>
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[95dvh] w-[95vw] max-w-lg overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{t('title', { name: card.name })}</DialogTitle>
            <DialogDescription>{t('description')}</DialogDescription>
          </DialogHeader>

          <div className="rounded-xl bg-muted px-6 py-5">
            <CreditCardVisual
              className="mx-auto max-w-xs"
              name={card.name}
              color={color}
              cardStyle={style}
              amountLabel={t(card.creditLimit === null ? 'balance' : 'limit')}
              amount={formatter.format(card.creditLimit ?? card.balance)}
              closingDay={card.closingDay}
              dueDay={card.dueDay}
            />
          </div>

          <div
            role="group"
            aria-label={t('styles')}
            className="grid grid-cols-2 gap-3 sm:grid-cols-3"
          >
            {([null, ...CARD_STYLES] as const).map((option) => {
              const look = cardLook(option, color)
              const active = option === style
              return (
                <button
                  key={option ?? 'classic'}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setStyle(option)}
                  className={cn('rounded-xl text-left', focus)}
                >
                  <span
                    className={cn(
                      'relative block aspect-[1.586] w-full rounded-xl border border-foreground/15 bg-cover bg-origin-border',
                      active &&
                        'ring-2 ring-violet-500 ring-offset-2 ring-offset-background',
                    )}
                    style={{
                      backgroundColor: look.base,
                      backgroundImage:
                        look.kind === 'art' ? `url(${look.image})` : undefined,
                    }}
                  >
                    {look.kind === 'classic' && (
                      <span
                        className="absolute bottom-3 right-3 h-4 w-7 -skew-x-12 rounded-sm"
                        style={{ backgroundColor: look.accent }}
                      />
                    )}
                    {active && (
                      <span className="absolute left-2 top-2 grid h-6 w-6 place-items-center rounded-full bg-violet-600 text-white">
                        <Check aria-hidden className="h-4 w-4" />
                      </span>
                    )}
                  </span>
                  <span className="mt-1.5 block text-sm font-medium">
                    {t(option ?? 'classic')}
                  </span>
                </button>
              )
            })}
          </div>

          {/* uma arte já tem as próprias cores */}
          {!isCardArt(style) && (
            <div role="group" aria-label={t('color')} className="space-y-2">
              <p className="text-sm font-medium">{t('color')}</p>
              <div className="flex flex-wrap items-center gap-2">
                {CARD_COLORS.map((option) => (
                  <button
                    key={option}
                    type="button"
                    aria-label={t('colorOption', { color: option })}
                    aria-pressed={color === option}
                    onClick={() => setColor(option)}
                    className={cn(
                      'h-9 w-9 rounded-full ring-offset-2 ring-offset-background',
                      focus,
                      color === option && 'ring-2 ring-foreground',
                    )}
                    style={{ backgroundColor: option }}
                  />
                ))}
                <label
                  className={cn(
                    'flex h-9 cursor-pointer items-center gap-2 rounded-full border px-3 text-sm ring-offset-2 ring-offset-background has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-violet-500',
                    customColor && 'ring-2 ring-foreground',
                  )}
                >
                  <input
                    type="color"
                    value={color}
                    onChange={(event) => setColor(event.target.value)}
                    className="h-5 w-5 cursor-pointer rounded border-0 bg-transparent p-0 focus:outline-none"
                  />
                  {t('otherColor')}
                </label>
              </div>
            </div>
          )}

          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="secondary" onClick={() => setOpen(false)}>
              {t('cancel')}
            </Button>
            <Button disabled={isPending} onClick={() => mutate()}>
              {isPending ? <Loader2 className="animate-spin" /> : t('save')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
