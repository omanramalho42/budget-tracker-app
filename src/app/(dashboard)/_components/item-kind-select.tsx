'use client'

import { useTranslations } from 'next-intl'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { itemKinds, type ItemKind } from '@/lib/item-kinds'

export default function ItemKindSelect({
  value,
  onChange,
  disabled,
  itemName,
}: {
  value: ItemKind | null
  onChange: (kind: ItemKind) => void
  disabled?: boolean
  itemName: string
}) {
  const t = useTranslations('ItemKindSelect')
  const tKind = useTranslations('ItemKinds')
  return (
    <Select
      // o Radix só mostra o placeholder com texto vazio
      value={value ?? ''}
      onValueChange={(kind) => onChange(kind as ItemKind)}
      disabled={disabled}
    >
      <SelectTrigger
        className="h-8 text-xs"
        aria-label={t('expenseTypeOf', { itemName: itemName || t('unnamedItem') })}
      >
        <SelectValue placeholder={t('automaticType')} />
      </SelectTrigger>
      <SelectContent>
        {itemKinds.map((kind) => (
          <SelectItem key={kind} value={kind}>
            {tKind(kind)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
