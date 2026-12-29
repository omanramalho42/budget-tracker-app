'use client'

import type { ComponentProps } from 'react'

import { Input } from '@/components/ui/input'
import { formatMoney } from '@/lib/reminders'

/** Valor em centavos: cada número digitado entra pela direita. */
export function CentsInput({
  cents,
  currency,
  onCents,
  ...props
}: {
  cents: number
  currency: string
  onCents: (cents: number) => void
} & Omit<ComponentProps<typeof Input>, 'value' | 'onChange'>) {
  return (
    <Input
      {...props}
      inputMode="numeric"
      value={cents ? formatMoney(cents / 100, currency) : ''}
      placeholder={formatMoney(0, currency)}
      onChange={(event) =>
        onCents(
          Math.min(
            1_000_000_000,
            Number(event.target.value.replace(/\D/g, '').slice(0, 12)),
          ),
        )
      }
    />
  )
}
