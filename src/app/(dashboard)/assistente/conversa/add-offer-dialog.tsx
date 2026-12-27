'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useForm } from 'react-hook-form'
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
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import type { PurchaseProblem } from '@/lib/services/purchase-agent'
import { AddOfferSchema, type AddOfferInput } from '@/schema/purchase'

import { AddPurchaseOffer } from '../../_actions/purchases'

/** Opção que a pessoa achou por conta própria, com preço e link. */
export function AddOfferDialog({
  bundleId,
  slot,
  title,
  currency,
  onDone,
  onClose,
}: {
  bundleId: string
  slot: number
  title: string
  currency: string
  onDone: (result: { problem: PurchaseProblem | null }) => Promise<void>
  onClose: () => void
}) {
  const t = useTranslations('Purchases')
  const form = useForm<AddOfferInput>({
    resolver: zodResolver(AddOfferSchema),
    defaultValues: { bundleId, slot, title },
  })
  const add = useMutation({
    mutationFn: (input: AddOfferInput) => AddPurchaseOffer(input),
    onSuccess: async (result) => {
      await onDone(result)
      onClose()
    },
    onError: () => toast.error(t('somethingWentWrong')),
  })
  const field = (
    name: 'title' | 'merchant' | 'productUrl' | 'estimatedDeliveryAt',
    label: string,
    props: React.ComponentProps<typeof Input> = {},
  ) => (
    <FormField
      control={form.control}
      name={name}
      render={({ field: input, fieldState }) => (
        <FormItem>
          <FormLabel>{label}</FormLabel>
          <FormControl>
            <Input
              {...props}
              {...input}
              value={input.value ?? ''}
              // campo opcional apagado volta a não ser informado
              onChange={(event) => input.onChange(event.target.value || null)}
            />
          </FormControl>
          {fieldState.error && (
            <p role="alert" className="text-sm font-medium text-destructive">
              {t('checkField')}
            </p>
          )}
        </FormItem>
      )}
    />
  )

  return (
    <Dialog open onOpenChange={(open) => !open && !add.isPending && onClose()}>
      <DialogContent className="max-h-[92dvh] w-[95vw] max-w-md overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t('addOption')}</DialogTitle>
          <DialogDescription>{t('addDescription')}</DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form
            className="space-y-4"
            onSubmit={form.handleSubmit((values) => add.mutate(values))}
          >
            {field('title', t('fieldTitle'), { maxLength: 200 })}
            <div className="grid grid-cols-2 gap-3">
              <MoneyInput
                form={form}
                name="price"
                label={t('fieldPrice')}
                placeholder="0,00"
                currency={currency}
              />
              <MoneyInput
                form={form}
                name="shippingCost"
                label={t('fieldShipping')}
                placeholder="0,00"
                currency={currency}
              />
            </div>
            {field('merchant', t('fieldMerchant'), { maxLength: 80 })}
            {field('productUrl', t('fieldUrl'), {
              type: 'url',
              inputMode: 'url',
              placeholder: 'https://',
            })}
            {field('estimatedDeliveryAt', t('fieldDelivery'), { type: 'date' })}
            <DialogFooter className="gap-2">
              <Button
                type="button"
                variant="secondary"
                disabled={add.isPending}
                onClick={onClose}
              >
                {t('back')}
              </Button>
              <Button type="submit" disabled={add.isPending}>
                {add.isPending && (
                  <Loader2 aria-hidden className="mr-2 size-4 animate-spin" />
                )}
                {t('addAndChoose')}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
