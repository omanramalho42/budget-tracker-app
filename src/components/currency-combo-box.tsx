'use client'

import { useLocale, useTranslations } from 'next-intl'
import * as React from 'react'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { useMediaQuery } from '@/hooks/use-media-query'
import { Button } from '@/components/ui/button'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command'
import { Drawer, DrawerContent, DrawerTrigger } from '@/components/ui/drawer'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'

import { Currencies, currencyLabel, type Currency } from '@/lib/currencies'
import SkeletonWrapper from './skeleton-wrapper'
import { UserSettings } from '@prisma/client'
import { useEffect } from 'react'
import { updateUserCurrency } from '@/app/wizard/_actions/user-settings'
import { toast } from 'sonner'

export function CurrencyComboBox() {
  const t = useTranslations('CurrencyComboBox')
  const locale = useLocale()
  const [open, setOpen] = React.useState(false)
  const isDesktop = useMediaQuery('(min-width: 768px)')
  const [selectedOption, setSelectedOption] = React.useState<Currency | null>(
    null,
  )

  const userSettings = useQuery<UserSettings>({
    queryKey: ['userSettings'],
    queryFn: () => fetch('/api/user-settings').then((res) => res.json()),
  })

  useEffect(() => {
    if (!userSettings.data) return

    const userCurrency = Currencies.find(
      (currency) => currency.value === userSettings.data.currency,
    )

    if (userCurrency) setSelectedOption(userCurrency)
  }, [userSettings.data])

  const queryClient = useQueryClient()

  const mutation = useMutation({
    mutationFn: async (values: string) => {
      return await updateUserCurrency(values)
    },
    onSuccess: async (data: UserSettings) => {
      toast.success(t('currencyUpdated'), {
        id: 'update-currency',
      })

      setSelectedOption(
        Currencies.find((c) => c.value === data.currency) || null,
      )

      // novas contas bancárias passam a usar a moeda escolhida; cancela
      // buscas antigas para que não sobrescrevam a moeda nova
      await queryClient.cancelQueries({ queryKey: ['userSettings'] })
      queryClient.setQueryData(['userSettings'], data)
    },
    onError: (e) => {
      toast.error(t('somethingWentWrong'), {
        id: 'update-currency',
      })
    },
  })

  const selectOption = React.useCallback(
    (currency: Currency | null) => {
      if (!currency) {
        toast.error(t('pleaseSelectACurrency'))
        return
      }

      toast.loading(t('updatingCurrency'), {
        id: 'update-currency',
      })

      mutation.mutate(currency.value)
    },
    [mutation],
  )

  if (isDesktop) {
    return (
      <SkeletonWrapper isLoading={userSettings.isFetching}>
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <Button
              variant="outline"
              className="w-full justify-start"
              disabled={mutation.isPending}
            >
              {selectedOption ? (
                <>{currencyLabel(selectedOption, locale)}</>
              ) : (
                <>{t('chooseCurrency')}</>
              )}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-72 p-0" align="start">
            <OptionList setOpen={setOpen} setSelectedOption={selectOption} />
          </PopoverContent>
        </Popover>
      </SkeletonWrapper>
    )
  }

  return (
    <SkeletonWrapper isLoading={userSettings.isFetching}>
      <Drawer open={open} onOpenChange={setOpen}>
        <DrawerTrigger asChild>
          <Button
            variant="outline"
            className="w-full justify-start"
            disabled={mutation.isPending}
          >
            {selectedOption ? <>{currencyLabel(selectedOption, locale)}</> : <>{t('chooseCurrency')}</>}
          </Button>
        </DrawerTrigger>
        <DrawerContent>
          <div className="mt-4 border-t">
            <OptionList setOpen={setOpen} setSelectedOption={selectOption} />
          </div>
        </DrawerContent>
      </Drawer>
    </SkeletonWrapper>
  )
}

function OptionList({
  setOpen,
  setSelectedOption,
}: {
  setOpen: (open: boolean) => void
  setSelectedOption: (currency: Currency | null) => void
}) {
  const t = useTranslations('CurrencyComboBox')
  const locale = useLocale()
  return (
    <Command>
      <CommandInput placeholder={t('filterOptions')} />
      <CommandList>
        <CommandEmpty>{t('noResultsFound')}</CommandEmpty>
        <CommandGroup>
          {Currencies.map((currency) => (
            <CommandItem
              key={currency.value}
              value={currency.value}
              keywords={[currencyLabel(currency, locale)]}
              onSelect={(value) => {
                setSelectedOption(
                  Currencies.find((priority) => priority.value === value) ||
                    null,
                )
                setOpen(false)
              }}
            >
              {currencyLabel(currency, locale)}
            </CommandItem>
          ))}
        </CommandGroup>
      </CommandList>
    </Command>
  )
}
