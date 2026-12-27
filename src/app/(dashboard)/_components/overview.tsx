'use client'

import { useTranslations } from 'next-intl'
import React, { useEffect, useState } from 'react'
import { format, parseISO, startOfMonth } from 'date-fns'
import { toast } from 'sonner'
import { SaveIcon } from 'lucide-react'

import { validDateRange } from '@/schema/overview'
import { UserSettings } from '@prisma/client'
import { DateRangePicker } from '@/components/ui/date-range-picker'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'

import StatsCards from './stats-cards'
import CategoriesStats from './categories-stats'
import AccountsOverview from './accounts-overview'

interface OverviewProps {
  userSettings: UserSettings
  history?: React.ReactNode
}

function Overview({ userSettings, history }: OverviewProps) {
  const t = useTranslations('Overview')
  const [record, setRecord] = useState(false)

  const storageKey = '@overview-filters:' + userSettings.userId
  const [accountId, handleAccountChange] = useState<string | null>(null)
  const [dateRange, setDateRange] = useState<{
    from: Date
    to: Date
  }>({
    from: startOfMonth(new Date()),
    to: new Date(),
  })

  useEffect(() => {
    try {
      const value = localStorage.getItem(storageKey)
      if (!value) return
      const saved = JSON.parse(value)
      const range = { from: parseISO(saved.from), to: parseISO(saved.to) }
      if (!validDateRange(range)) return
      setDateRange(range)
      handleAccountChange(
        typeof saved.accountId === 'string' ? saved.accountId : null,
      )
      setRecord(true)
    } catch {
      toast.error(t('couldntRestoreTheFilters'))
    }
  }, [storageKey, t])

  useEffect(() => {
    if (!record) return
    try {
      localStorage.setItem(
        storageKey,
        JSON.stringify({
          from: format(dateRange.from, 'yyyy-MM-dd'),
          to: format(dateRange.to, 'yyyy-MM-dd'),
          accountId,
        }),
      )
    } catch {
      setRecord(false)
      toast.error(t('couldntSaveTheFiltersInThis'))
    }
  }, [dateRange, accountId, record, storageKey, t])

  const handleSaveToggle = () => {
    if (record) {
      try {
        localStorage.removeItem(storageKey)
      } catch {
        toast.error(t('couldntRemoveTheSavedFilters'))
        return
      }
    }
    setRecord(!record)
  }

  const handleUpdate = ({ range }: { range: { from: Date; to?: Date } }) => {
    const { from, to } = range
    if (!from || !to) return

    if (!validDateRange({ from, to })) {
      toast.error(t('selectAPeriodOfUpTo'))
      return
    }
    setDateRange({ from, to })
  }

  return (
    <section data-tour="home-overview" className="min-w-0">
      <div className="flex flex-col gap-4 pb-4 sm:flex-row sm:items-end sm:justify-between">
        <h2 className="text-xl font-bold sm:text-2xl">{t('overview')}</h2>

        <div className="flex w-full items-center gap-2 sm:w-auto">
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  onClick={handleSaveToggle}
                  aria-pressed={record}
                  aria-label={t('rememberPeriodAndAccountInThis')}
                  variant="outline"
                  size="icon"
                  className="shrink-0"
                >
                  <SaveIcon
                    className={cn(
                      'h-4 w-4 transition-colors',
                      record ? 'text-emerald-500' : 'text-muted-foreground',
                    )}
                  />
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                {record
                  ? t('periodAndAccountSavedClickTo')
                  : t('rememberPeriodAndAccountInThis')}
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>

          <div className="min-w-0 flex-1 sm:flex-none [&>button]:w-full">
            <DateRangePicker
              key={`${dateRange.from.toISOString()}-${dateRange.to.toISOString()}`}
              initialDateFrom={dateRange.from}
              initialDateTo={dateRange.to}
              showCompare={false}
              align="center"
              onUpdate={handleUpdate}
            />
          </div>
        </div>
      </div>

      <div className="flex min-w-0 flex-col gap-4">
        <AccountsOverview
          userSettings={userSettings}
          selectedAccountId={accountId}
          onSelect={handleAccountChange}
        />

        <StatsCards
          userSettings={userSettings}
          from={dateRange.from}
          to={dateRange.to}
          accountId={accountId}
        />

        {history && (
          <h3 className="pt-2 text-lg font-semibold">
            {t('categoriesAndHistory')}
          </h3>
        )}
        <div
          className={
            history ? 'grid min-w-0 gap-4 lg:grid-cols-2 lg:items-stretch' : ''
          }
        >
          <CategoriesStats
            userSettings={userSettings}
            from={dateRange.from}
            to={dateRange.to}
            accountId={accountId}
            compact={Boolean(history)}
          />
          {history}
        </div>
      </div>
    </section>
  )
}

export default Overview
