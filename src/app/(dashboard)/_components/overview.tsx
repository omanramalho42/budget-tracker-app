'use client'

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
}

function Overview({ userSettings }: OverviewProps) {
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
      toast.error('Não foi possível recuperar os filtros.')
    }
  }, [storageKey])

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
      toast.error('Não foi possível salvar os filtros neste navegador.')
    }
  }, [dateRange, accountId, record, storageKey])

  const handleSaveToggle = () => {
    if (record) {
      try {
        localStorage.removeItem(storageKey)
      } catch {
        toast.error('Não foi possível remover os filtros salvos.')
        return
      }
    }
    setRecord(!record)
  }

  const handleUpdate = ({ range }: { range: { from: Date; to?: Date } }) => {
    const { from, to } = range
    if (!from || !to) return

    if (!validDateRange({ from, to })) {
      toast.error('Selecione um período de até 1 ano.')
      return
    }
    setDateRange({ from, to })
  }

  return (
    <section aria-labelledby="overview-title" className="min-w-0">
      <div className="flex flex-col gap-4 pb-4 sm:flex-row sm:items-end sm:justify-between">
        <h2
          id="overview-title"
          className="text-2xl font-bold tracking-tight sm:text-3xl"
        >
          Visão geral
        </h2>

        <div className="flex w-full items-center gap-2 sm:w-auto">
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  onClick={handleSaveToggle}
                  aria-pressed={record}
                  aria-label="Lembrar período e conta neste navegador"
                  variant="outline"
                  size="icon"
                  className={cn(
                    'size-11 shrink-0 rounded-xl',
                    record &&
                      'border-violet-600 bg-violet-500/10 dark:border-violet-300',
                  )}
                >
                  <SaveIcon
                    className={cn(
                      'h-4 w-4 transition-colors',
                      record
                        ? 'text-violet-700 dark:text-violet-300'
                        : 'text-muted-foreground',
                    )}
                  />
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                {record
                  ? 'Período e conta salvos. Clique para esquecer.'
                  : 'Lembrar período e conta neste navegador'}
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>

          <div className="min-w-0 flex-1 sm:flex-none [&>button]:min-h-11 [&>button]:w-full [&>button]:rounded-xl">
            <DateRangePicker
              key={`${dateRange.from.toISOString()}-${dateRange.to.toISOString()}`}
              initialDateFrom={dateRange.from}
              initialDateTo={dateRange.to}
              showCompare={false}
              locale="pt-BR"
              align="center"
              onUpdate={handleUpdate}
            />
          </div>
        </div>
      </div>

      <div className="flex min-w-0 flex-col gap-4 sm:gap-5">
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

        <CategoriesStats
          userSettings={userSettings}
          from={dateRange.from}
          to={dateRange.to}
          accountId={accountId}
        />
      </div>
    </section>
  )
}

export default Overview
