'use client'

import {
  forwardRef,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ComponentPropsWithoutRef,
} from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { getCountries, getCountryCallingCode } from 'libphonenumber-js/min'

import { Input } from '@/components/ui/input'
import { DEFAULT_COUNTRY, parseLocale } from '@/i18n/config'
import { caretAfter, maskPhone, type PhoneCountry } from '@/lib/phone-mask'
import { cn } from '@/lib/utils'

type Props = Omit<
  ComponentPropsWithoutRef<'input'>,
  'value' | 'onChange' | 'type'
> & {
  /** Número com o código do país, como `+5585999998888`, ou vazio. */
  value: string
  onChange: (value: string) => void
}

/** Telefone com a escolha do país e a máscara dele. */
export const PhoneInput = forwardRef<HTMLInputElement, Props>(
  function PhoneInput({ value, onChange, className, ...props }, ref) {
    const t = useTranslations('PhoneInput')
    const locale = useLocale()
    const [typed, setTyped] = useState(() =>
      maskPhone(value, parseLocale(locale)?.country ?? DEFAULT_COUNTRY),
    )
    const input = useRef<HTMLInputElement>(null)
    useImperativeHandle(ref, () => input.current!)

    // a máscara reescreve o texto, o que levaria o cursor para o fim
    const caret = useRef<number | null>(null)
    useLayoutEffect(() => {
      if (caret.current === null) return
      input.current?.setSelectionRange(caret.current, caret.current)
      caret.current = null
    })

    const countries = useMemo(() => {
      const names = new Intl.DisplayNames(locale, { type: 'region' })
      return getCountries()
        .map((code) => ({ code, name: names.of(code) ?? code }))
        .sort((a, b) => a.name.localeCompare(b.name, locale))
    }, [locale])

    const update = (text: string, country: PhoneCountry) => {
      const next = maskPhone(text, country, typed.text)
      setTyped(next)
      onChange(next.value)
      return next
    }

    return (
      <div className="grid gap-2 sm:grid-cols-[2fr_3fr]">
        <select
          aria-label={t('country')}
          className="h-9 w-full min-w-0 rounded-md border border-input bg-background px-3 text-base md:text-sm"
          value={typed.country}
          onChange={(event) =>
            update(typed.text, event.target.value as PhoneCountry)
          }
        >
          {countries.map(({ code, name }) => (
            <option key={code} value={code}>
              {name} (+{getCountryCallingCode(code)})
            </option>
          ))}
        </select>
        <Input
          {...props}
          ref={input}
          type="tel"
          className={cn('min-w-0', className)}
          value={typed.text}
          onChange={(event) => {
            const { value: text, selectionStart } = event.target
            const next = update(text, typed.country)
            caret.current = caretAfter(text, selectionStart, next.text)
          }}
        />
      </div>
    )
  },
)
