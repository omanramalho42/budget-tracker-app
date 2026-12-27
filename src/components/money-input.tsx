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
import { cn } from '@/lib/utils'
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
  // mostra o símbolo da moeda em uma caixa ao lado, fora do campo
  splitSymbol?: boolean
  className?: string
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
  const symbol = props.splitSymbol
    ? moneyFormatter.formatToParts(0).find(({ type }) => type === 'currency')
        ?.value
    : undefined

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
            <div className="flex">
              {symbol && (
                <span
                  aria-hidden
                  className="flex shrink-0 items-center rounded-l-md border border-r-0 border-input bg-muted px-3 text-sm text-muted-foreground"
                >
                  {symbol}
                </span>
              )}
              <FormControl>
                <Input
                  className={cn(symbol && 'rounded-l-none', props.className)}
                  placeholder={props.placeholder}
                  type="text"
                  inputMode={symbol ? 'numeric' : undefined}
                  value={symbol ? value.replace(symbol, '').trim() : value}
                  onChange={(ev) => {
                    const formatted = ev.target.value
                    setValue(formatted)

                    const digits = formatted.replace(/\D/g, '')
                    const negative =
                      props.allowNegative && formatted.trim().startsWith('-')
                    const realValue =
                      ((negative ? -1 : 1) * Number(digits)) / 100

                    field.onChange(realValue)
                  }}
                />
              </FormControl>
            </div>
            <FormMessage />
          </FormItem>
        )
      }}
    />
  )
}
