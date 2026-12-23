'use client'

import { useTranslations } from 'next-intl'
import { DateRangePicker } from '@/components/ui/date-range-picker'
import SaveFilterButton from '@/components/save-filter-button'
import { useSavedDateFilter } from '@/hooks/use-saved-date-filter'
import { validDateRange } from '@/schema/overview'
import { useUser } from '@clerk/nextjs'
import React from 'react'
import { toast } from 'sonner'
import TransactionTable from './_components/transaction-table'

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
  const { dateRange, setDateRange, isSaved, toggleSaved, isLoaded } =
    useSavedDateFilter(storageKey)

  return (
    <>
      <div className="border-b bg-card">
        <div className="mx-6 flex flex-wrap items-center justify-between gap-6 py-8">
          <div>
            <p className="text-3xl font-bold">{t('transactionHistory')}</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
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
          </div>
        </div>
      </div>
      <div className="mx-8">
        {isLoaded && (
          <TransactionTable from={dateRange.from} to={dateRange.to} />
        )}
      </div>
    </>
  )
}

export default TransactionsPage
