import { z } from 'zod'

import { COUNTRY_CODES, LANGUAGES, type CountryCode } from '@/i18n/config'
import { Currencies } from '@/lib/currencies'

export const UpdateUserCurrencySchema = z.object({
  currency: z.custom((value) => {
    const found = Currencies.some((c) => c.value === value)

    if (!found) {
      throw new Error(`invalid currency ${value}`)
    }

    return value
  }),
})

export const UpdateUserRegionSchema = z.object({
  country: z.enum(COUNTRY_CODES as [CountryCode, ...CountryCode[]]),
  language: z.enum(LANGUAGES),
  /** Troca também a moeda pela do país (usado no /wizard). */
  applyCurrency: z.boolean().default(false),
})

export type UpdateUserRegionInput = z.input<typeof UpdateUserRegionSchema>
