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
import { localToday } from '@/lib/reminders'
import { wishDay, type WishTime } from '@/lib/wishes'
import { SaveWishSchema, type SaveWishInput } from '@/schema/wish'

import { SaveWish, type Wish } from '../../_actions/wishes'
import { WishTimeSelect } from '../../_components/wish-time-select'

import { wishesKey } from './wish-list'

type Fields = {
  title: string
  price?: number | null
  merchant: string
  productUrl: string
}

/** Inclui ou edita um produto da lista de desejos. */
export function WishDialog({
  wish,
  onClose,
}: {
  wish?: Wish
  onClose: () => void
}) {
  const t = useTranslations('Wishes')
  const client = useQueryClient()
  const [time, setTime] = useState<WishTime>('month')
  // ao editar, a data combinada vale até a pessoa escolher outra
  const [keepsDay, setKeepsDay] = useState(Boolean(wish))
  const [invalid, setInvalid] = useState(false)
  const form = useForm<Fields>({
    defaultValues: {
      title: wish?.title ?? '',
      price: wish?.price ?? null,
      merchant: wish?.merchant ?? '',
      productUrl: wish?.productUrl ?? '',
    },
  })
  const save = useMutation({
    mutationFn: (input: SaveWishInput) => SaveWish(input),
    onSuccess: async () => {
      toast.success(t('saved'))
      await client.invalidateQueries({ queryKey: wishesKey })
      onClose()
    },
    onError: () => toast.error(t('failed')),
  })
  const submit = form.handleSubmit((values) => {
    const input = SaveWishSchema.safeParse({
      id: wish?.id,
      title: values.title,
      price: values.price ?? undefined,
      merchant: values.merchant || null,
      productUrl: values.productUrl.trim() || null,
      wantedAt: keepsDay ? wish?.wantedAt : wishDay(time, localToday()),
    })
    setInvalid(!input.success)
    if (input.success) save.mutate(input.data)
  })
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-2xl">
        <DialogHeader className="text-left">
          <DialogTitle>{t(wish ? 'edit' : 'add')}</DialogTitle>
          <DialogDescription>{t('dialogHint')}</DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form id="wish-form" onSubmit={submit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="wish-title">{t('product')}</Label>
              <Input
                id="wish-title"
                maxLength={200}
                className="h-11 text-base sm:text-sm"
                {...form.register('title')}
              />
            </div>
            <MoneyInput
              form={form}
              name="price"
              label={t('price')}
              placeholder="0,00"
              splitSymbol
              className="h-11"
            />
            <div className="space-y-2">
              <Label htmlFor="wish-time">{t('when')}</Label>
              {keepsDay ? (
                <Button
                  id="wish-time"
                  type="button"
                  variant="outline"
                  className="h-11 w-full"
                  onClick={() => setKeepsDay(false)}
                >
                  {t('changeWhen')}
                </Button>
              ) : (
                <WishTimeSelect
                  id="wish-time"
                  value={time}
                  onChange={setTime}
                />
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="wish-store">{t('store')}</Label>
              <Input
                id="wish-store"
                maxLength={80}
                className="h-11 text-base sm:text-sm"
                {...form.register('merchant')}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="wish-link">{t('link')}</Label>
              <Input
                id="wish-link"
                type="url"
                inputMode="url"
                placeholder="https://"
                className="h-11 text-base sm:text-sm"
                {...form.register('productUrl')}
              />
            </div>
            {invalid && (
              <p role="alert" className="text-sm font-medium text-destructive">
                {t('invalid')}
              </p>
            )}
          </form>
        </Form>
        <DialogFooter>
          <Button
            type="submit"
            form="wish-form"
            className="h-11"
            disabled={save.isPending}
          >
            {save.isPending && (
              <Loader2 aria-hidden className="mr-2 size-4 animate-spin" />
            )}
            {t('save')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
