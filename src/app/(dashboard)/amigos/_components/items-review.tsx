'use client'

import { useEffect, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { Category } from '@prisma/client'
import { Loader2 } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import { toast } from 'sonner'

import AccountPicker, {
  useAccounts,
} from '@/app/(dashboard)/_components/account-picker'
import { DeclineItems, TakeItems } from '@/app/(dashboard)/_actions/item-shares'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useCategoryName } from '@/hooks/use-category-name'
import { useSocialAction } from '@/hooks/use-social'
import { UNCATEGORIZED } from '@/lib/constants'
import { formatMoney } from '@/lib/reminders'
import { playUiSound } from '@/lib/ui-sounds'
import type { SharedItem, TakeItemsInput } from '@/schema/item-share'

const NONE = '__none__'
type Item = SharedItem & { index: number }

/** Escolhe quais itens entram, com a categoria e o banco de quem aplica. */
export function ItemsReview({
  share,
  received,
  onClose,
}: {
  share: { id: string; currency: string; items: Item[] }
  /** Recebidos podem ser descartados; os que voltaram, só lançados. */
  received: boolean
  onClose: () => void
}) {
  const t = useTranslations('SharedItems')
  const locale = useLocale()
  const categoryName = useCategoryName()
  const queryClient = useQueryClient()
  // a lista fica como estava ao abrir, mesmo que os dados sejam buscados de novo
  const [items] = useState(share.items)
  const [chosen, setChosen] = useState(
    () => new Set(items.map(({ index }) => index)),
  )
  const [categories, setCategories] = useState<Record<number, string>>({})
  const [accountId, setAccountId] = useState<string | null>(null)
  const suggested = useRef(false)
  const accounts = useAccounts().data
  useEffect(() => {
    // só uma vez, para respeitar quem escolher "sem conta"
    if (suggested.current || !Array.isArray(accounts)) return
    suggested.current = true
    const same = accounts.filter(({ currency }) => currency === share.currency)
    const main = same.find(({ isDefault }) => isDefault)
    setAccountId((main ?? (same.length === 1 ? same[0] : null))?.id ?? null)
  }, [accounts, share.currency])

  const { data: list } = useQuery<Category[]>({
    queryKey: ['categories', 'expanse'],
    queryFn: () =>
      fetch('/api/categories?type=expanse').then((response) => response.json()),
  })
  const own = (Array.isArray(list) ? list : []).filter(
    ({ name }) => name !== UNCATEGORIZED,
  )
  // a sugestão veio das categorias de quem enviou
  const categoryOf = (item: Item) =>
    categories[item.index] ??
    (own.some(({ name }) => name === item.category) ? item.category! : NONE)

  const take = useSocialAction(
    (input: TakeItemsInput) => TakeItems(input),
    ({ created, skipped }) => {
      if (created) playUiSound('money-out')
      toast.success(t(skipped ? 'takenSkipped' : 'taken', { created, skipped }))
      for (const key of ['transactions', 'overview', 'accounts'])
        void queryClient.invalidateQueries({ queryKey: [key] })
      onClose()
    },
  )
  const decline = useSocialAction(
    (id: string) => DeclineItems(id),
    () => {
      toast.success(t('declined'))
      onClose()
    },
  )
  const busy = take.isPending || decline.isPending
  const total = items.reduce(
    (sum, item) => (chosen.has(item.index) ? sum + item.amount : sum),
    0,
  )
  return (
    <div className="min-w-0 space-y-5">
      <ul className="divide-y rounded-xl border">
        {items.map((item) => {
          const on = chosen.has(item.index)
          return (
            <li key={item.index} className="space-y-2 p-3 text-sm">
              <label className="flex min-h-11 items-center gap-3">
                <Checkbox
                  checked={on}
                  onCheckedChange={(value) => {
                    const next = new Set(chosen)
                    if (value === true) next.add(item.index)
                    else next.delete(item.index)
                    setChosen(next)
                  }}
                />
                <span className="min-w-0 flex-1">
                  <span className="block break-words font-medium">
                    {item.description}
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    {new Date(`${item.date}T00:00:00Z`).toLocaleDateString(
                      locale,
                      { timeZone: 'UTC' },
                    )}
                    {item.installmentTotal &&
                      ` · ${t('installment', {
                        current: item.installmentCurrent ?? 1,
                        total: item.installmentTotal,
                      })}`}
                  </span>
                </span>
                <span className="shrink-0 font-semibold tabular-nums">
                  {formatMoney(item.amount, share.currency)}
                </span>
              </label>
              {on && (
                <Select
                  value={categoryOf(item)}
                  onValueChange={(value) =>
                    setCategories({ ...categories, [item.index]: value })
                  }
                >
                  <SelectTrigger
                    className="ml-7 h-10 w-[calc(100%-1.75rem)]"
                    aria-label={t('categoryOf', { name: item.description })}
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NONE}>{t('noCategory')}</SelectItem>
                    {own.map(({ id, name, icon }) => (
                      <SelectItem key={id} value={name}>
                        {icon} {categoryName(name)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </li>
          )
        })}
      </ul>
      <div className="space-y-2">
        <Label>{t('account')}</Label>
        <AccountPicker
          value={accountId}
          onChange={setAccountId}
          currency={share.currency}
        />
      </div>
      <div className="grid gap-2">
        <Button
          className="min-h-12 gap-2"
          disabled={!chosen.size || busy}
          onClick={() =>
            take.mutate({
              id: share.id,
              accountId,
              picks: items
                .filter(({ index }) => chosen.has(index))
                .map((item) => {
                  const category = categoryOf(item)
                  return {
                    index: item.index,
                    category: category === NONE ? null : category,
                  }
                }),
            })
          }
        >
          {take.isPending && (
            <Loader2 aria-hidden className="size-4 animate-spin" />
          )}
          {t('apply', {
            count: chosen.size,
            total: formatMoney(total, share.currency),
          })}
        </Button>
        <div className="grid grid-cols-2 gap-2">
          <Button
            variant="outline"
            className="min-h-11"
            disabled={busy}
            onClick={onClose}
          >
            {t(received ? 'onlyRead' : 'later')}
          </Button>
          {received && (
            <Button
              variant="outline"
              className="min-h-11 text-rose-500 hover:text-rose-500"
              disabled={busy}
              onClick={() => decline.mutate(share.id)}
            >
              {t('discard')}
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}
