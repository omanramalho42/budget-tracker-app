'use client'

import { useCallback, useEffect, useState } from 'react'
import { differenceInCalendarDays, startOfMonth } from 'date-fns'

import {
  type DateRangePresetName,
  getPresetRange,
  isDateRangePreset,
} from '@/components/ui/date-range-picker'
import { MAX_DATE_RANGE_DAYS } from '@/lib/constants'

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

const isValidRange = ({ from, to }: DateFilterRange): boolean => {
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) return false
  const days = differenceInCalendarDays(to, from)
  return days >= 0 && days <= MAX_DATE_RANGE_DAYS
}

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

    const range = { from: new Date(stored.from), to: new Date(stored.to) }
    return isValidRange(range) ? { range } : null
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
      from: range.from.toISOString(),
      to: range.to.toISOString(),
      preset,
    }
    window.localStorage.setItem(storageKey, JSON.stringify(value))
  } catch {
    // Storage may be unavailable (private mode, quota): keep working in memory
  }
}

function removeStoredFilter(storageKey: string) {
  try {
    window.localStorage.removeItem(storageKey)
  } catch {
    // ignore
  }
}

/**
 * Keeps a date range filter and, when the user chooses to save it, persists it
 * in the browser so it is restored the next time the app is opened.
 */
export function useSavedDateFilter(storageKey: string) {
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
      if (isSaved) writeStoredFilter(storageKey, range, newPreset)
    },
    [isSaved, storageKey],
  )

  /** Saves or forgets the current filter. Returns whether it is now saved. */
  const toggleSaved = useCallback(() => {
    const next = !isSaved

    if (next) writeStoredFilter(storageKey, dateRange, preset)
    else removeStoredFilter(storageKey)

    setIsSaved(next)
    return next
  }, [dateRange, isSaved, preset, storageKey])

  return { dateRange, setDateRange, isSaved, toggleSaved, isLoaded }
}
