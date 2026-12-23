import { useMemo } from 'react'
import type { UserSettings } from '@prisma/client'
import { useQuery } from '@tanstack/react-query'

import { DEFAULT_CURRENCY } from '@/lib/currencies'
import { GetFormatterForCurrency } from '@/lib/helpers'

export function useUserSettings() {
  return useQuery<UserSettings>({
    queryKey: ['userSettings'],
    queryFn: () => fetch('/api/user-settings').then((res) => res.json()),
  })
}

/** Formata valores na moeda escolhida pela pessoa. */
export function useMoney() {
  const currency = useUserSettings().data?.currency || DEFAULT_CURRENCY
  return useMemo(() => GetFormatterForCurrency(currency), [currency])
}
