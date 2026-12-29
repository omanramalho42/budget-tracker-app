'use client'

import { useState } from 'react'
import { Loader2 } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useForm } from 'react-hook-form'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'

import MoneyInput from '@/components/money-input'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Form } from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { localToday } from '@/lib/reminders'
import { playUiSound } from '@/lib/ui-sounds'
import { WARRANTIES } from '@/lib/wishes'
import { BuyWishSchema, type BuyWishInput } from '@/schema/wish'

import { BuyWish, type Wish } from '../../_actions/wishes'
import AccountPicker from '../../_components/account-picker'
import CategoryPicker from '../../_components/category-picker'

/** "Comprei": confere o valor e lança o gasto. */
export function BuyWishDialog({
  wish,
  onClose,
  onBought,
}: {
  wish: Wish
  onClose: () => void
  onBought: () => void
}) {
  const t = useTranslations('Wishes')
  const client = useQueryClient()
  const [accountId, setAccountId] = useState<string | null>(null)
  const [category, setCategory] = useState('')
  const [warranty, setWarranty] = useState('12')
  const [invalid, setInvalid] = useState(false)
  const form = useForm<{ amount?: number | null; date: string }>({
    defaultValues: { amount: wish.price, date: localToday() },
  })
  const buy = useMutation({
    mutationFn: (input: BuyWishInput) => BuyWish(input),
    onSuccess: async () => {
      playUiSound('money-out')
      toast.success(t('bought'))
      onBought()
      // o lançamento muda saldos, histórico e análises de outras telas
      await client.invalidateQueries()
    },
    onError: () => toast.error(t('failed')),
  })
  const submit = form.handleSubmit(({ amount, date }) => {
    const input = BuyWishSchema.safeParse({
      id: wish.id,
      amount: amount ?? undefined,
      date,
      accountId,
      category,
      warrantyMonths: Number(warranty),
    })
    const ok = input.success && date <= localToday()
    setInvalid(!ok)
    if (ok) buy.mutate(input.data)
  })
  return (
    <Dialog open onOpenChange={(open) => !open && !buy.isPending && onClose()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-2xl">
        <DialogHeader className="text-left">
          <DialogTitle className="break-words pr-6 leading-snug">
            {t('buyTitle', { title: wish.title })}
          </DialogTitle>
          <DialogDescription>
            {t(wish.goal ? 'buyHintGoal' : 'buyHint')}
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form id="buy-wish-form" onSubmit={submit} className="space-y-4">
            <MoneyInput
              form={form}
              name="amount"
              label={t('paid')}
              placeholder="0,00"
              splitSymbol
              className="h-11"
            />
            <div className="space-y-2">
              <Label htmlFor="buy-date">{t('date')}</Label>
              <Input
                id="buy-date"
                type="date"
                max={localToday()}
                className="block h-11"
                {...form.register('date')}
              />
            </div>
            <div className="space-y-2">
              <Label>{t('category')}</Label>
              <CategoryPicker
                type="expanse"
                value={category}
                onChange={setCategory}
              />
            </div>
            <div className="space-y-2">
              <Label>{t('account')}</Label>
              <AccountPicker
                value={accountId}
                onChange={setAccountId}
                currency={wish.currency}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="buy-warranty">{t('warranty')}</Label>
              <Select value={warranty} onValueChange={setWarranty}>
                <SelectTrigger id="buy-warranty" className="h-11">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {WARRANTIES.map((months) => (
                    <SelectItem key={months} value={String(months)}>
                      {t('warrantyMonths', { count: months })}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {invalid && (
              <p role="alert" className="text-sm font-medium text-destructive">
                {t('invalidBuy')}
              </p>
            )}
          </form>
        </Form>
        <DialogFooter>
          <Button
            type="submit"
            form="buy-wish-form"
            className="h-11"
            disabled={buy.isPending}
          >
            {buy.isPending && (
              <Loader2 aria-hidden className="mr-2 size-4 animate-spin" />
            )}
            {t('buyConfirm')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
