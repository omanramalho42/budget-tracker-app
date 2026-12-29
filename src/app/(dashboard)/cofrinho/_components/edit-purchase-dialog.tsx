'use client'

import { useRef, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { useFormatter, useTranslations } from 'next-intl'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { formatCnpj } from '@/lib/cnpj'
import { parseDay } from '@/lib/reminders'
import { WARRANTIES } from '@/lib/wishes'
import {
  EditPurchaseSchema,
  type EditPurchaseInput,
} from '@/schema/direct-purchase'

import { EditPurchase, SetPurchasePhoto } from '../../_actions/direct-purchases'
import type { Wish } from '../../_actions/wishes'

import { ProductPhotoField } from './file-fields'
import { usePhotoReducer } from './use-proof-upload'

const KEEP = 'keep'

/** Muda nome, foto, loja e garantia de um produto comprado. */
export function EditPurchaseDialog({
  wish,
  onClose,
}: {
  wish: Wish
  onClose: () => void
}) {
  const t = useTranslations('Wishes')
  const format = useFormatter()
  const client = useQueryClient()
  const reduce = usePhotoReducer()
  const [photo, setPhoto] = useState<File | null>(null)
  const [warranty, setWarranty] = useState(wish.warrantyUntil ? KEEP : '0')
  const [invalid, setInvalid] = useState(false)
  const sending = useRef(false)
  const form = useForm({
    defaultValues: {
      title: wish.title,
      description: wish.description ?? '',
      merchant: wish.merchant ?? '',
      cnpj: wish.cnpj ? formatCnpj(wish.cnpj) : '',
    },
  })
  const save = useMutation({
    mutationFn: async (input: EditPurchaseInput) => {
      await EditPurchase(input)
      if (!photo) return true
      try {
        const data = new FormData()
        data.append('id', wish.id)
        data.append('photo', await reduce(photo))
        await SetPurchasePhoto(data)
        return true
      } catch {
        return false
      }
    },
    onSuccess: async (sent) => {
      if (sent) toast.success(t('purchaseSaved'))
      else toast.warning(t('proofFailed'))
      onClose()
      await client.invalidateQueries()
    },
    onError: () => toast.error(t('failed')),
    onSettled: () => {
      sending.current = false
    },
  })
  const submit = form.handleSubmit((values) => {
    if (sending.current) return
    const input = {
      ...values,
      id: wish.id,
      warrantyMonths: warranty === KEEP ? null : Number(warranty),
    }
    const ok = EditPurchaseSchema.safeParse(input).success
    setInvalid(!ok)
    if (!ok) return
    sending.current = true
    save.mutate(input)
  })
  return (
    <Dialog open onOpenChange={(open) => !open && !save.isPending && onClose()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-2xl">
        <DialogHeader className="text-left">
          <DialogTitle>{t('editPurchase')}</DialogTitle>
          <DialogDescription>
            {t(wish.recorded ? 'amountStays' : 'purchaseHint')}
          </DialogDescription>
        </DialogHeader>
        <form
          id="edit-purchase"
          onSubmit={submit}
          className="min-w-0 space-y-4"
        >
          <ProductPhotoField
            file={photo}
            current={wish.imageUrl}
            onPick={setPhoto}
          />
          <div className="space-y-2">
            <Label htmlFor="edit-title">{t('product')}</Label>
            <Input
              id="edit-title"
              maxLength={200}
              className="h-11 text-base sm:text-sm"
              {...form.register('title')}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="edit-details">{t('details')}</Label>
            <Textarea
              id="edit-details"
              maxLength={500}
              rows={3}
              placeholder={t('detailsHint')}
              className="text-base sm:text-sm"
              {...form.register('description')}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="edit-store">{t('store')}</Label>
            <Input
              id="edit-store"
              maxLength={180}
              className="h-11 text-base sm:text-sm"
              {...form.register('merchant')}
            />
          </div>
          {/* sem o gasto, não há onde guardar de qual empresa é o preço */}
          {wish.recorded && (
            <div className="space-y-2">
              <Label htmlFor="edit-cnpj">{t('cnpj')}</Label>
              <Input
                id="edit-cnpj"
                maxLength={18}
                autoComplete="off"
                className="h-11 text-base sm:text-sm"
                {...form.register('cnpj')}
              />
              <p className="text-xs text-muted-foreground">{t('cnpjHint')}</p>
            </div>
          )}
          <div className="space-y-2">
            <Label htmlFor="edit-warranty">{t('warranty')}</Label>
            <Select value={warranty} onValueChange={setWarranty}>
              <SelectTrigger id="edit-warranty" className="h-11">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {wish.warrantyUntil && (
                  <SelectItem value={KEEP}>
                    {t('warrantyKeep', {
                      date: format.dateTime(parseDay(wish.warrantyUntil), {
                        dateStyle: 'medium',
                        timeZone: 'UTC',
                      }),
                    })}
                  </SelectItem>
                )}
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
              {t('invalidEdit')}
            </p>
          )}
        </form>
        <DialogFooter>
          <Button
            type="submit"
            form="edit-purchase"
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
