'use client'

import { useTranslations } from 'next-intl'
import React from 'react'

import { useAccounts } from '@/app/(dashboard)/_components/account-picker'
import AccountDialog from '@/app/(dashboard)/_components/account-dialog'

import { AccountIcon } from '@/components/account-icon'
import SkeletonWrapper from '@/components/skeleton-wrapper'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'

import { GetFormatterForCurrency } from '@/lib/helpers'
import { BankAccountTypeLabel } from '@/schema/account'

import { Plus } from 'lucide-react'

export function WizardAccounts() {
  const t = useTranslations('WizardAccounts')
  const tType = useTranslations('Validation')
  const accountsQuery = useAccounts()
  const accounts = Array.isArray(accountsQuery.data) ? accountsQuery.data : []

  return (
    <div className="flex flex-col gap-3">
      <SkeletonWrapper
        isLoading={accountsQuery.isFetching && !accountsQuery.data}
      >
        {accounts.length > 0 && (
          <ul className="flex flex-col gap-2">
            {accounts.map((account) => (
              <li
                key={account.id}
                className="flex items-center justify-between gap-3 rounded-md border border-l-4 p-3"
                style={{ borderLeftColor: account.color }}
              >
                <div className="flex min-w-0 items-center gap-2">
                  <AccountIcon
                    type={account.type}
                    className="h-4 w-4 shrink-0 text-muted-foreground"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">
                      {account.name}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {[
                        account.institution,
                        tType(BankAccountTypeLabel[account.type]),
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="outline">{account.currency}</Badge>
                  <span className="text-sm font-semibold">
                    {GetFormatterForCurrency(account.currency).format(
                      account.balance,
                    )}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </SkeletonWrapper>

      <AccountDialog
        trigger={
          <Button variant="outline" className="w-full gap-2 border-dashed">
            <Plus className="h-4 w-4" />
            {accounts.length > 0
              ? t('addAnotherCard')
              : t('addCard')}
          </Button>
        }
      />
    </div>
  )
}
