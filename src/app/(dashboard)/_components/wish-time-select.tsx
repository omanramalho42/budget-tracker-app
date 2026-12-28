'use client'

import { useTranslations } from 'next-intl'

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { WISH_TIMES, type WishTime } from '@/lib/wishes'

/** "Quando você quer comprar?", de hoje a sem pressa. */
export function WishTimeSelect({
  id,
  value,
  onChange,
}: {
  id: string
  value: WishTime
  onChange: (value: WishTime) => void
}) {
  const t = useTranslations('Wishes')
  return (
    <Select value={value} onValueChange={(next) => onChange(next as WishTime)}>
      <SelectTrigger id={id} className="h-11">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {WISH_TIMES.map((time) => (
          <SelectItem key={time} value={time}>
            {t(`time_${time}`)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
