'use client'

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
  const { dateRange, setDateRange, isSaved, toggleSaved, isLoaded } =
    useSavedDateFilter(storageKey)

  return (
    <>
      <div className="border-b bg-card/60">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-6 sm:px-6 sm:py-8">
          <div>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Histórico de transações</h1>
          </div>
          <div className="flex flex-wrap items-center gap-3 [&_button]:rounded-xl">
            <SaveFilterButton
              isSaved={isSaved}
              onToggle={toggleSaved}
              disabled={!isLoaded}
            />
            <DateRangePicker
              locale="pt-BR"
              key={dateRange.from.getTime() + '-' + dateRange.to.getTime()}
              initialDateFrom={dateRange.from}
              initialDateTo={dateRange.to}
              showCompare={false}
              onUpdate={(values) => {
                const { from, to } = values.range

                if (!from || !to) return

                if (!validDateRange({ from, to })) {
                  toast.error('Selecione um período de até 1 ano.')
                  return
                }
                setDateRange({ from, to }, values.preset)
              }}
            />
          </div>
        </div>
      </div>
      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        {isLoaded && (
          <TransactionTable from={dateRange.from} to={dateRange.to} />
        )}
      </div>
    </>
  )
}

export default TransactionsPage
