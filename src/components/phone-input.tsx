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
import { Check, ChevronsUpDown } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import { getCountries, getCountryCallingCode } from 'libphonenumber-js/min'

import { Button } from '@/components/ui/button'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command'
import { Input } from '@/components/ui/input'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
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
  /** Visual do botão do país, para telas fora do painel. */
  countryClassName?: string
}

const Flag = ({ country }: { country: PhoneCountry }) => (
  // eslint-disable-next-line @next/next/no-img-element
  <img
    src={`/flags/${country}.svg`}
    alt=""
    width={21}
    height={14}
    loading="lazy"
    className="h-3.5 w-[21px] shrink-0 rounded-[2px] object-cover ring-1 ring-foreground/10"
  />
)

/** Telefone com a escolha do país e a máscara dele. */
export const PhoneInput = forwardRef<HTMLInputElement, Props>(
  function PhoneInput(
    { value, onChange, className, countryClassName, ...props },
    ref,
  ) {
    const t = useTranslations('PhoneInput')
    const locale = useLocale()
    const [typed, setTyped] = useState(() =>
      maskPhone(value, parseLocale(locale)?.country ?? DEFAULT_COUNTRY),
    )
    const [open, setOpen] = useState(false)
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
      <div className="flex gap-2">
        {/* modal: sem isso a lista não rola dentro de um diálogo */}
        <Popover open={open} onOpenChange={setOpen} modal>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="outline"
              role="combobox"
              disabled={props.disabled}
              aria-expanded={open}
              aria-label={`${t('country')}: ${countries.find(({ code }) => code === typed.country)?.name} (+${getCountryCallingCode(typed.country)})`}
              className={cn(
                'shrink-0 gap-2 px-3 font-normal',
                countryClassName,
              )}
            >
              <Flag country={typed.country} />
              +{getCountryCallingCode(typed.country)}
              <ChevronsUpDown className="h-4 w-4 shrink-0 opacity-50" />
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-72 p-0" align="start">
            <Command>
              <CommandInput placeholder={t('search')} />
              <CommandList>
                <CommandEmpty>{t('none')}</CommandEmpty>
                <CommandGroup>
                  {countries.map(({ code, name }) => (
                    <CommandItem
                      key={code}
                      value={name}
                      // acha "mexico" sem acento, a sigla e o código
                      keywords={[
                        code,
                        `+${getCountryCallingCode(code)}`,
                        name.normalize('NFD').replace(/[\u0300-\u036f]/g, ''),
                      ]}
                      onSelect={() => {
                        update(typed.text, code)
                        setOpen(false)
                      }}
                    >
                      <Flag country={code} />
                      <span className="ml-2 truncate">{name}</span>
                      <span className="ml-1 text-muted-foreground">
                        +{getCountryCallingCode(code)}
                      </span>
                      <Check
                        className={cn(
                          'ml-auto h-4 w-4 shrink-0',
                          code !== typed.country && 'opacity-0',
                        )}
                      />
                    </CommandItem>
                  ))}
                </CommandGroup>
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>
        <Input
          {...props}
          ref={input}
          type="tel"
          className={cn('h-11 min-w-0', className)}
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
