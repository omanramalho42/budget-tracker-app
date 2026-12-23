'use client'

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { itemKindLabels, itemKinds, type ItemKind } from '@/lib/item-kinds'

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
  return (
    <Select
      // o Radix só mostra o placeholder com texto vazio
      value={value ?? ''}
      onValueChange={(kind) => onChange(kind as ItemKind)}
      disabled={disabled}
    >
      <SelectTrigger
        className="h-8 text-xs"
        aria-label={`Tipo de gasto de ${itemName || 'item sem nome'}`}
      >
        <SelectValue placeholder="Tipo automático" />
      </SelectTrigger>
      <SelectContent>
        {itemKinds.map((kind) => (
          <SelectItem key={kind} value={kind}>
            {itemKindLabels[kind]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
