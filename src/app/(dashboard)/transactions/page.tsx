'use client'

import { DateRangePicker } from '@/components/ui/date-range-picker'
import SaveFilterButton from '@/components/save-filter-button'
import { useSavedDateFilter } from '@/hooks/use-saved-date-filter'
import { MAX_DATE_RANGE_DAYS, MAX_DATE_RANGE_LABEL } from '@/lib/constants'
import { differenceInDays } from 'date-fns'
import React from 'react'
import { toast } from 'sonner'
import TransactionTable from './_components/transaction-table'

const STORAGE_KEY = '@transactions-date-filter'

function TransactionsPage() {
  const { dateRange, setDateRange, isSaved, toggleSaved, isLoaded } =
    useSavedDateFilter(STORAGE_KEY)

  return (
    <>
      <div className="border-b bg-card">
        <div className="mx-6 flex flex-wrap items-center justify-between gap-6 py-8">
          <div>
            <p className="text-3xl font-bold">Histórico de transações</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <SaveFilterButton
              isSaved={isSaved}
              onToggle={toggleSaved}
              disabled={!isLoaded}
            />
            <DateRangePicker
              initialDateFrom={dateRange.from}
              initialDateTo={dateRange.to}
              showCompare={false}
              onUpdate={(values) => {
                const { from, to } = values.range

                if (!from || !to) return

                if (differenceInDays(to, from) > MAX_DATE_RANGE_DAYS) {
                  toast.error(
                    `A seleção entre datas é muito grande. O máximo permitido é ${MAX_DATE_RANGE_LABEL}.`,
                  )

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
