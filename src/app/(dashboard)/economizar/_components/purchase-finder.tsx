'use client'

import Link from 'next/link'
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Loader2, MessageCircle, Search } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'

import { CHAT_PATH } from '@/components/monny-call/voice-call-provider'
import MoneyInput from '@/components/money-input'
import SkeletonWrapper from '@/components/skeleton-wrapper'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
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
import { Textarea } from '@/components/ui/textarea'
import { MAX_WISHES, StartPurchaseSchema } from '@/schema/purchase'

import { GetRecentPurchases, StartPurchase } from '../../_actions/purchases'
import { PurchaseCard } from '../../assistente/conversa/purchase-card'

const RECENT = ['monny', 'recent-purchases'] as const
const NO_CATEGORY = 'none'

type Fields = {
  items: string
  category: string
  budget?: number | null
  deliveryDeadline: string
}
const DEFAULTS: Fields = {
  items: '',
  category: NO_CATEGORY,
  budget: null,
  deliveryDeadline: '',
}

/** Procura produtos sem passar pelo chat, com o mesmo cartão do Monny. */
export default function PurchaseFinder() {
  const t = useTranslations('Purchases')
  const client = useQueryClient()
  const form = useForm<Fields>({ defaultValues: DEFAULTS })
  const [invalid, setInvalid] = useState(false)
  const recent = useQuery({
    queryKey: RECENT,
    queryFn: () => GetRecentPurchases(),
  })
  const categories = useQuery<{ id: string; name: string; icon: string }[]>({
    queryKey: ['categories', 'expanse'],
    queryFn: () =>
      fetch('/api/categories?type=expanse').then((res) => res.json()),
  })
  const start = useMutation({
    mutationFn: (input: Parameters<typeof StartPurchase>[0]) =>
      StartPurchase(input),
    onSuccess: async () => {
      // teto, categoria e prazo ficam para a próxima busca
      form.setValue('items', '')
      await client.invalidateQueries({ queryKey: ['monny'] })
    },
    onError: () => toast.error(t('somethingWentWrong')),
  })
  const submit = form.handleSubmit((values) => {
    const input = StartPurchaseSchema.safeParse({
      items: values.items.split('\n').flatMap((line) => line.trim() || []),
      category: values.category === NO_CATEGORY ? null : values.category,
      budget: values.budget || null,
      deliveryDeadline: values.deliveryDeadline || null,
    })
    setInvalid(!input.success)
    if (input.success) start.mutate(input.data)
  })

  return (
    <main className="mx-auto grid w-full max-w-screen-2xl items-start gap-6 px-4 py-7 sm:px-6 lg:grid-cols-[22rem_minmax(0,1fr)] lg:px-8">
      <div className="space-y-5">
        <div className="space-y-1">
          <h1 className="text-3xl font-bold">{t('findTitle')}</h1>
          <p className="text-muted-foreground">{t('findDescription')}</p>
        </div>
        <Card className="rounded-2xl">
          <CardContent className="pt-6">
            <Form {...form}>
              <form onSubmit={submit} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="purchase-items">{t('findItems')}</Label>
                  <Textarea
                    id="purchase-items"
                    rows={3}
                    placeholder={t('findPlaceholder')}
                    aria-invalid={invalid}
                    aria-describedby="purchase-items-hint"
                    {...form.register('items')}
                  />
                  <p
                    id="purchase-items-hint"
                    role={invalid ? 'alert' : undefined}
                    className={
                      invalid
                        ? 'text-sm font-medium text-destructive'
                        : 'text-xs text-muted-foreground'
                    }
                  >
                    {t('findHint', { max: MAX_WISHES })}
                  </p>
                </div>
                <MoneyInput
                  form={form}
                  name="budget"
                  label={t('findBudget')}
                  placeholder="0,00"
                />
                <div className="space-y-2">
                  <Label htmlFor="purchase-category">{t('findCategory')}</Label>
                  <Select
                    value={form.watch('category')}
                    onValueChange={(value) => form.setValue('category', value)}
                  >
                    <SelectTrigger id="purchase-category">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={NO_CATEGORY}>
                        {t('findNoCategory')}
                      </SelectItem>
                      {(Array.isArray(categories.data)
                        ? categories.data
                        : []
                      ).map(({ id, name, icon }) => (
                        <SelectItem key={id} value={name}>
                          {icon} {name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="purchase-deadline">{t('findDeadline')}</Label>
                  <Input
                    id="purchase-deadline"
                    type="date"
                    {...form.register('deliveryDeadline')}
                  />
                </div>
                <Button
                  type="submit"
                  className="w-full gap-2"
                  disabled={start.isPending}
                >
                  {start.isPending ? (
                    <Loader2 aria-hidden className="size-4 animate-spin" />
                  ) : (
                    <Search aria-hidden className="size-4" />
                  )}
                  {t('findButton')}
                </Button>
              </form>
            </Form>
          </CardContent>
        </Card>
      </div>

      <SkeletonWrapper isLoading={recent.isLoading}>
        <div className="min-w-0 space-y-5">
          {recent.isError ? (
            <div className="flex items-center justify-between gap-3 rounded-2xl border p-4">
              {t('somethingWentWrong')}
              <Button variant="outline" onClick={() => recent.refetch()}>
                {t('tryAgain')}
              </Button>
            </div>
          ) : recent.data?.length ? (
            recent.data.map(({ id, conversationId }) => (
              <div key={id} className="space-y-2">
                <PurchaseCard id={id} />
                <Button variant="ghost" size="sm" className="gap-2" asChild>
                  <Link href={`${CHAT_PATH}?c=${conversationId}`}>
                    <MessageCircle aria-hidden className="size-4" />
                    {t('continueWithMonny')}
                  </Link>
                </Button>
              </div>
            ))
          ) : (
            <p className="rounded-2xl border border-dashed p-8 text-center text-muted-foreground">
              {t('findEmpty')}
            </p>
          )}
        </div>
      </SkeletonWrapper>
    </main>
  )
}
