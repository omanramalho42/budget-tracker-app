'use client'

import { useReducer, useEffect } from 'react'
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from './ui/form'
import { Input } from './ui/input'
import { UseFormReturn } from 'react-hook-form'
import { useUserSettings } from '@/hooks/use-money'
import { Currencies, DEFAULT_CURRENCY } from '@/lib/currencies'

type TextInputProps = {
  form: UseFormReturn<any>
  name: string
  label: string
  placeholder: string
  // permite valores negativos (ex.: saldo inicial de conta no cheque especial)
  allowNegative?: boolean
  // moeda usada na máscara (padrão: a escolhida pela pessoa)
  currency?: string
}

const formatters = new Map<string, Intl.NumberFormat>()
function getMoneyFormatter(currency: string) {
  let formatter = formatters.get(currency)
  if (!formatter) {
    const locale = Currencies.find((c) => c.value === currency)?.locale
    formatter = Intl.NumberFormat(locale || 'pt-BR', {
      style: 'currency',
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
    formatters.set(currency, formatter)
  }
  return formatter
}

export default function MoneyInput(props: TextInputProps) {
  const settings = useUserSettings()
  const moneyFormatter = getMoneyFormatter(
    props.currency ?? (settings.data?.currency || DEFAULT_CURRENCY),
  )
  const [value, setValue] = useReducer((_: any, next: string) => {
    const negative = props.allowNegative && next.trim().startsWith('-')
    const digits = next.replace(/\D/g, '')
    const formatted = moneyFormatter.format(Number(digits) / 100)
    return negative ? `-${formatted.replace('-', '')}` : formatted
  }, '')

  return (
    <FormField
      control={props.form.control}
      name={props.name}
      render={({ field }) => {
        // 🔥 sincroniza quando valor vem de fora (IA)
        useEffect(() => {
          if (field.value !== undefined && field.value !== null) {
            setValue(moneyFormatter.format(field.value))
          }
        }, [field.value, moneyFormatter])

        return (
          <FormItem>
            <FormLabel>{props.label}</FormLabel>
            <FormControl>
              <Input
                placeholder={props.placeholder}
                type="text"
                value={value}
                onChange={(ev) => {
                  const formatted = ev.target.value
                  setValue(formatted)

                  const digits = formatted.replace(/\D/g, '')
                  const negative =
                    props.allowNegative && formatted.trim().startsWith('-')
                  const realValue = ((negative ? -1 : 1) * Number(digits)) / 100

                  field.onChange(realValue)
                }}
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )
      }}
    />
  )
}
