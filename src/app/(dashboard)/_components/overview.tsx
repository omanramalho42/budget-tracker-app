'use client'

import React, { useEffect, useRef, useState } from 'react'
import { differenceInDays, startOfMonth } from 'date-fns'
import { toast } from 'sonner'
import { SaveIcon } from 'lucide-react'

import { MAX_DATE_RANGE_DAYS } from '@/lib/constants'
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

import { getCookie, setCookie, deleteCookie } from '@/lib/cookie'

const COOKIE_KEY = '@overview-date-filter'

interface OverviewProps {
  userSettings: UserSettings
}

function Overview({ userSettings }: OverviewProps) {
  const [record, setRecord] = useState(false)
  const isFirstRender = useRef(true)

  const [dateRange, setDateRange] = useState<{
    from: Date
    to: Date
  }>({
    from: startOfMonth(new Date()),
    to: new Date(),
  })

  // Carrega o filtro salvo no mount
  useEffect(() => {
    try {
      const saved = getCookie(COOKIE_KEY)
      if (saved) {
        const parsed = JSON.parse(saved as string)
        setDateRange({
          from: new Date(parsed.from),
          to: new Date(parsed.to),
        })
        setRecord(true)
      }
    } catch {
      deleteCookie(COOKIE_KEY)
    }
  }, [])

  // Salva ou remove o cookie quando o usuário alterna o botão
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false
      return
    }

    if (record) {
      setCookie(
        COOKIE_KEY,
        JSON.stringify({
          from: dateRange.from.toISOString(),
          to: dateRange.to.toISOString(),
        }),
      )
      toast.success('Filtro salvo com sucesso ✅')
    } else {
      deleteCookie(COOKIE_KEY)
      toast.warning('Filtro salvo desativado ❌')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [record])

  // Mantém o cookie atualizado quando o período muda
  useEffect(() => {
    if (!record) return

    setCookie(
      COOKIE_KEY,
      JSON.stringify({
        from: dateRange.from.toISOString(),
        to: dateRange.to.toISOString(),
      }),
    )
  }, [dateRange, record])

  const handleSaveToggle = () => {
    setRecord((prev) => !prev)
  }

  const handleUpdate = ({
    range,
  }: {
    range: { from: Date; to?: Date }
  }) => {
    const { from, to } = range
    if (!from || !to) return

    if (differenceInDays(to, from) > MAX_DATE_RANGE_DAYS) {
      toast.error(
        `A seleção entre datas é muito grande. Máximo ${MAX_DATE_RANGE_DAYS} dias`,
      )
      return
    }

    setDateRange({ from, to })
  }

  return (
    <section className="w-full">
      <div className="flex flex-col gap-4 py-4 sm:py-6 md:flex-row md:items-end md:justify-between">
        <h2 className="text-2xl font-bold sm:text-3xl">Visão geral</h2>

        <div className="flex w-full items-center gap-3 md:w-auto">
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  onClick={handleSaveToggle}
                  variant="outline"
                  size="icon"
                  className="shrink-0"
                  aria-label="Salvar filtro de período"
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
                  ? 'Filtro salvo automaticamente'
                  : 'Clique para salvar o filtro'}
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>

          <div className="min-w-0 flex-1 md:flex-none">
            <DateRangePicker
              key={`${dateRange.from.toISOString()}-${dateRange.to.toISOString()}`}
              initialDateFrom={dateRange.from}
              initialDateTo={dateRange.to}
              showCompare={false}
              align="end"
              onUpdate={handleUpdate}
            />
          </div>
        </div>
      </div>

      <div className="flex w-full flex-col gap-4">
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
      </div>
    </section>
  )
}

export default Overview