'use client'

import { useTranslations } from 'next-intl'
import { toast } from 'sonner'
import { useCallback, useEffect, useState } from 'react'
import { format, parseISO, startOfMonth } from 'date-fns'

import {
  type DateRangePresetName,
  getPresetRange,
  isDateRangePreset,
} from '@/components/ui/date-range-picker'
import { validDateRange } from '@/schema/overview'

export interface DateFilterRange {
  from: Date
  to: Date
}

interface StoredDateFilter {
  from: string
  to: string
  /**
   * When the filter was a preset (e.g. "Este mês"), the preset is restored
   * relative to the current day instead of the dates saved at that time.
   */
  preset?: DateRangePresetName
}

const defaultRange = (): DateFilterRange => ({
  from: startOfMonth(new Date()),
  to: new Date(),
})

function readStoredFilter(
  storageKey: string,
): { range: DateFilterRange; preset?: DateRangePresetName } | null {
  try {
    const raw = window.localStorage.getItem(storageKey)
    if (!raw) return null

    const stored = JSON.parse(raw) as Partial<StoredDateFilter>

    if (isDateRangePreset(stored.preset)) {
      const { from, to } = getPresetRange(stored.preset)
      return { range: { from, to: to ?? from }, preset: stored.preset }
    }

    if (!stored.from || !stored.to) return null

    const range = { from: parseISO(stored.from), to: parseISO(stored.to) }
    return validDateRange(range) ? { range } : null
  } catch {
    return null
  }
}

function writeStoredFilter(
  storageKey: string,
  range: DateFilterRange,
  preset?: DateRangePresetName,
) {
  try {
    const value: StoredDateFilter = {
      from: format(range.from, 'yyyy-MM-dd'),
      to: format(range.to, 'yyyy-MM-dd'),
      preset,
    }
    window.localStorage.setItem(storageKey, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}

function removeStoredFilter(storageKey: string) {
  try {
    window.localStorage.removeItem(storageKey)
    return true
  } catch {
    return false
  }
}

/**
 * Keeps a date range filter and, when the user chooses to save it, persists it
 * in the browser so it is restored the next time the app is opened.
 */
export function useSavedDateFilter(storageKey: string) {
  const t = useTranslations('SavedDateFilter')
  const [dateRange, setDateRangeState] = useState<DateFilterRange>(defaultRange)
  const [preset, setPreset] = useState<DateRangePresetName | undefined>(
    'thisMonth',
  )
  const [isSaved, setIsSaved] = useState(false)
  const [isLoaded, setIsLoaded] = useState(false)

  // Restore the saved filter once, on mount (localStorage is client-only)
  useEffect(() => {
    const stored = readStoredFilter(storageKey)

    if (stored) {
      setDateRangeState(stored.range)
      setPreset(stored.preset)
      setIsSaved(true)
    } else {
      // Drop corrupted or out-of-range data
      removeStoredFilter(storageKey)
    }

    setIsLoaded(true)
  }, [storageKey])

  const setDateRange = useCallback(
    (range: DateFilterRange, newPreset?: DateRangePresetName) => {
      setDateRangeState(range)
      setPreset(newPreset)
      if (isSaved && !writeStoredFilter(storageKey, range, newPreset)) {
        setIsSaved(false)
        toast.error(t('couldntUpdateTheSavedFilter'))
      }
    },
    [isSaved, storageKey],
  )

  /** Saves or forgets the current filter. Returns whether it is now saved. */
  const toggleSaved = useCallback(() => {
    const next = !isSaved

    const success = next
      ? writeStoredFilter(storageKey, dateRange, preset)
      : removeStoredFilter(storageKey)
    if (!success) {
      toast.error(t('couldntUpdateTheSavedFilter'))
      return null
    }

    setIsSaved(next)
    return next
  }, [dateRange, isSaved, preset, storageKey])

  return { dateRange, setDateRange, isSaved, toggleSaved, isLoaded }
}
