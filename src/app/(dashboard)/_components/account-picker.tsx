'use client'

import { useTranslations } from 'next-intl'
import React from 'react'

import { useQuery } from '@tanstack/react-query'

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

import { GetAccountsResponseType } from '@/app/api/accounts/route'

export const NO_ACCOUNT = 'none'

export function useAccounts() {
  return useQuery<GetAccountsResponseType>({
    queryKey: ['accounts'],
    queryFn: () => fetch('/api/accounts').then((res) => res.json()),
  })
}

interface AccountPickerProps {
  value?: string | null
  onChange: (value: string | null) => void
  placeholder?: string
  /** Mostra só as contas nesta moeda. */
  currency?: string
  /** Mostra só as contas deste tipo. */
  type?: GetAccountsResponseType[number]['type']
}

export default function AccountPicker({
  value,
  onChange,
  placeholder,
  currency,
  type,
}: AccountPickerProps) {
  const t = useTranslations('AccountPicker')
  const accountsQuery = useAccounts()
  const accounts = (
    Array.isArray(accountsQuery.data) ? accountsQuery.data : []
  ).filter(
    (account) =>
      (!currency || account.currency === currency) &&
      (!type || account.type === type),
  )

  return (
    <Select
      value={value || NO_ACCOUNT}
      onValueChange={(next) => {
        // o Radix avisa um valor vazio quando a opção ainda não carregou
        if (next) onChange(next === NO_ACCOUNT ? null : next)
      }}
    >
      <SelectTrigger>
        <SelectValue placeholder={placeholder ?? t('selectAnAccount')} />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={NO_ACCOUNT}>{t('noLinkedAccount')}</SelectItem>
        {accounts.map((account) => (
          <SelectItem key={account.id} value={account.id}>
            <span className="flex items-center gap-2">
              <span
                className="h-3 w-3 rounded-full"
                style={{ backgroundColor: account.color }}
              />
              {account.name}
              {account.institution && (
                <span className="text-xs text-muted-foreground">
                  · {account.institution}
                </span>
              )}
            </span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
