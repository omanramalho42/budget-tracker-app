'use client'

import { useId, useMemo, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { Check, ChevronsUpDown } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'

import { updateUserRegion } from '@/app/wizard/_actions/user-settings'
import { Button } from '@/components/ui/button'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command'
import { Label } from '@/components/ui/label'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  COUNTRIES,
  COUNTRY_CODES,
  DEFAULT_COUNTRY,
  DEFAULT_LANGUAGE,
  ENGLISH_FALLBACK,
  LANGUAGE_NAMES,
  LANGUAGES,
  parseLocale,
  type CountryCode,
  type Language,
} from '@/i18n/config'
import { cn } from '@/lib/utils'
import type { UpdateUserRegionInput } from '@/schema/user-settings'

/** "BR" → 🇧🇷 */
const flag = (country: CountryCode) =>
  String.fromCodePoint(
    ...Array.from(country, (letter) => 0x1f1a5 + letter.charCodeAt(0)),
  )

const TOAST_ID = 'update-region'

/**
 * País de origem e idioma do app. No /wizard (`applyDefaults`), escolher o
 * país também aplica o idioma e a moeda dele; depois disso cada um muda
 * sozinho, para não trocar a moeda de quem já tem transações.
 */
export function RegionPicker({ applyDefaults }: { applyDefaults?: boolean }) {
  const t = useTranslations('RegionPicker')
  const locale = useLocale()
  const saved = parseLocale(locale) ?? {
    country: DEFAULT_COUNTRY,
    language: DEFAULT_LANGUAGE,
  }
  const id = useId()
  const [open, setOpen] = useState(false)
  const reducedMotion = useReducedMotion()
  const router = useRouter()
  const queryClient = useQueryClient()

  const update = useMutation({
    // sem a função no meio, o React Query manda junto um contexto que a action
    // não consegue receber
    mutationFn: (input: UpdateUserRegionInput) => updateUserRegion(input),
    onMutate: () => {
      toast.loading(t('saving'), { id: TOAST_ID })
    },
    onSuccess: async () => {
      // a página volta do servidor no novo idioma, e os dados também podem
      // trazer textos traduzidos
      router.refresh()
      await queryClient.invalidateQueries()
      toast.dismiss(TOAST_ID)
    },
    onError: () => toast.error(t('failed'), { id: TOAST_ID }),
  })

  const { country, language } = update.isPending ? update.variables : saved

  const countries = useMemo(() => {
    const names = new Intl.DisplayNames(locale, { type: 'region' })
    return COUNTRY_CODES.map((code) => ({
      code,
      name: names.of(code) ?? code,
    })).sort((a, b) => a.name.localeCompare(b.name, locale))
  }, [locale])
  const countryName = countries.find(({ code }) => code === country)?.name

  const selectCountry = (next: CountryCode) => {
    setOpen(false)
    if (next === country) return
    update.mutate({
      country: next,
      language: applyDefaults ? COUNTRIES[next].language : language,
      applyCurrency: applyDefaults,
    })
  }

  return (
    <div className="space-y-3">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor={`${id}-country`}>{t('country')}</Label>
          <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
              <Button
                id={`${id}-country`}
                type="button"
                variant="outline"
                role="combobox"
                aria-expanded={open}
                className="w-full justify-between"
                disabled={update.isPending}
              >
                <span className="truncate">
                  {countryName
                    ? `${flag(country)} ${countryName}`
                    : t('chooseCountry')}
                </span>
                <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-72 p-0" align="start">
              <Command>
                <CommandInput placeholder={t('searchCountry')} />
                <CommandList>
                  <CommandEmpty>{t('noCountry')}</CommandEmpty>
                  <CommandGroup>
                    {countries.map(({ code, name }) => (
                      <CommandItem
                        key={code}
                        value={name}
                        // acha "mexico" sem acento e pelo código do país
                        keywords={[
                          code,
                          name.normalize('NFD').replace(/[\u0300-\u036f]/g, ''),
                        ]}
                        onSelect={() => selectCountry(code)}
                      >
                        <span aria-hidden className="mr-2">
                          {flag(code)}
                        </span>
                        {name}
                        <Check
                          className={cn(
                            'ml-auto h-4 w-4',
                            code !== country && 'opacity-0',
                          )}
                        />
                      </CommandItem>
                    ))}
                  </CommandGroup>
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>
        </div>
        <div className="space-y-2">
          <Label htmlFor={`${id}-language`}>{t('language')}</Label>
          <Select
            value={language}
            disabled={update.isPending}
            onValueChange={(next) =>
              update.mutate({ country, language: next as Language })
            }
          >
            <SelectTrigger id={`${id}-language`}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {LANGUAGES.map((code) => (
                <SelectItem key={code} value={code} lang={code}>
                  {LANGUAGE_NAMES[code]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      <AnimatePresence initial={false}>
        {language === 'en' && ENGLISH_FALLBACK.includes(country) && (
          <motion.p
            initial={reducedMotion ? false : { opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="text-sm text-muted-foreground"
          >
            {t('fallback')}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  )
}
