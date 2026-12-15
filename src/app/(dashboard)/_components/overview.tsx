'use client'

import React from 'react'
import { differenceInDays } from 'date-fns'
import { toast } from 'sonner'

import { MAX_DATE_RANGE_DAYS, MAX_DATE_RANGE_LABEL } from '@/lib/constants'
import { UserSettings } from '@prisma/client'
import {
  DateRangePicker,
  type DateRangePickerProps,
} from '@/components/ui/date-range-picker'
import SaveFilterButton from '@/components/save-filter-button'
import { useSavedDateFilter } from '@/hooks/use-saved-date-filter'

import StatsCards from './stats-cards'
import CategoriesStats from './categories-stats'

const STORAGE_KEY = '@overview-date-filter'

interface OverviewProps {
  userSettings: UserSettings
}

function Overview({ userSettings }: OverviewProps) {
  const { dateRange, setDateRange, isSaved, toggleSaved, isLoaded } =
    useSavedDateFilter(STORAGE_KEY)

  const handleUpdate: DateRangePickerProps['onUpdate'] = ({
    range,
    preset,
  }) => {
    const { from, to } = range
    if (!from || !to) return

    if (differenceInDays(to, from) > MAX_DATE_RANGE_DAYS) {
      toast.error(
        `A seleção entre datas é muito grande. O máximo permitido é ${MAX_DATE_RANGE_LABEL}.`,
      )
      return
    }

    setDateRange({ from, to }, preset)
  }

  return (
    <>
      <div className="container flex flex-col gap-4 py-6 sm:flex-row sm:items-end sm:justify-between">
        <h2 className="text-2xl font-bold sm:text-3xl">Visão geral</h2>

        <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:items-center">
          <SaveFilterButton
            isSaved={isSaved}
            onToggle={toggleSaved}
            disabled={!isLoaded}
          />

          <div className="w-full sm:w-auto">
            <DateRangePicker
              initialDateFrom={dateRange.from}
              initialDateTo={dateRange.to}
              showCompare={false}
              align="center"
              onUpdate={handleUpdate}
            />
          </div>
        </div>
      </div>

      <div className="container flex flex-col gap-2">
        {/* Wait for the saved filter to load to avoid fetching the default period first */}
        {isLoaded && (
          <>
            <StatsCards
              userSettings={userSettings}
              from={dateRange.from}
              to={dateRange.to}
            />

            <CategoriesStats
              userSettings={userSettings}
              from={dateRange.from}
              to={dateRange.to}
            />
          </>
        )}
      </div>
    </>
  )
}

export default Overview
