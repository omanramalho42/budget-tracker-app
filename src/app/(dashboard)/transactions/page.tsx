'use client'

import { useTranslations } from 'next-intl'
import { DateRangePicker } from '@/components/ui/date-range-picker'
import { AccountFilter } from '@/components/account-filter'
import SaveFilterButton from '@/components/save-filter-button'
import { useSavedDateFilter } from '@/hooks/use-saved-date-filter'
import { useSelectedAccount } from '@/hooks/use-selected-account'
import { validDateRange } from '@/schema/overview'
import { useUser } from '@clerk/nextjs'
import React from 'react'
import { toast } from 'sonner'
import TransactionTable from './_components/transaction-table'
import CreateTransactionDialog from '../_components/create-transaction-dialog'
import { Button } from '@/components/ui/button'
import { Plus } from 'lucide-react'

function TransactionsPage() {
  const { user } = useUser()
  if (!user) return null
  return (
    <TransactionHistory
      key={user.id}
      storageKey={'@transactions-date-filter:' + user.id}
    />
  )
}

function TransactionHistory({ storageKey }: { storageKey: string }) {
  const t = useTranslations('TransactionsPage')
  const { accountId } = useSelectedAccount()
  const { dateRange, setDateRange, isSaved, toggleSaved, isLoaded } =
    useSavedDateFilter(storageKey)

  return (
    <main data-tour="page" className="min-w-0">
      <div
        data-tour="transactions-period"
        className="border-b border-border/60 bg-card/30"
      >
        <div className="mx-auto flex w-full max-w-screen-xl flex-col gap-4 px-4 py-6 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
          <div>
            <h1 className="text-2xl font-bold sm:text-3xl">
              {t('transactionHistory')}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {t('description')}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <AccountFilter className="h-10 w-full sm:w-52" />
            <SaveFilterButton
              isSaved={isSaved}
              onToggle={toggleSaved}
              disabled={!isLoaded}
            />
            <DateRangePicker
              key={dateRange.from.getTime() + '-' + dateRange.to.getTime()}
              initialDateFrom={dateRange.from}
              initialDateTo={dateRange.to}
              showCompare={false}
              onUpdate={(values) => {
                const { from, to } = values.range

                if (!from || !to) return

                if (!validDateRange({ from, to })) {
                  toast.error(t('selectAPeriodOfUpTo'))
                  return
                }
                setDateRange({ from, to }, values.preset)
              }}
            />
            <CreateTransactionDialog
              type="expanse"
              trigger={
                <Button className="gap-2 bg-orange-600 text-white hover:bg-orange-700">
                  <Plus className="size-4" />
                  {t('newTransaction')}
                </Button>
              }
            />
          </div>
        </div>
      </div>
      <div
        data-tour="transactions-list"
        className="mx-auto w-full max-w-screen-xl px-4 py-6 sm:px-6 lg:px-8"
      >
        {isLoaded && (
          <TransactionTable
            from={dateRange.from}
            to={dateRange.to}
            accountId={accountId}
          />
        )}
      </div>
    </main>
  )
}

export default TransactionsPage
