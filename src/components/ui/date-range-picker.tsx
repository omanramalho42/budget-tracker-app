/* eslint-disable no-use-before-define */
/* eslint-disable max-lines */
'use client'

import React, { type FC, useState, useEffect, useRef } from 'react'
import { Button } from './button'
import { Popover, PopoverContent, PopoverTrigger } from './popover'
import { Calendar } from './calendar'
import { DateInput } from './date-input'
import { Label } from './label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from './select'
import { Switch } from './switch'
import {
  ChevronUpIcon,
  ChevronDownIcon,
  CheckIcon,
} from '@radix-ui/react-icons'
import { cn } from '@/lib/utils'
import {
  addDays,
  differenceInCalendarDays,
  subMonths,
  subYears,
} from 'date-fns'
import { ptBR } from 'date-fns/locale'
import { MAX_DATE_RANGE_DAYS, MAX_DATE_RANGE_LABEL } from '@/lib/constants'

export interface DateRangePickerProps {
  /** Click handler for applying the updates from DateRangePicker. */
  onUpdate?: (values: {
    range: DateRange
    rangeCompare?: DateRange
    /** Name of the preset matching the selected range, if any */
    preset?: DateRangePresetName
  }) => void
  /** Initial value for start date */
  initialDateFrom?: Date | string
  /** Initial value for end date */
  initialDateTo?: Date | string
  /** Initial value for start date for compare */
  initialCompareFrom?: Date | string
  /** Initial value for end date for compare */
  initialCompareTo?: Date | string
  /** Alignment of popover */
  align?: 'start' | 'center' | 'end'
  /** Option for locale */
  locale?: string
  /** Option for showing compare feature */
  showCompare?: boolean
  /** Maximum number of days allowed between start and end dates */
  maxDays?: number
}

const formatDate = (date: Date, locale: string = 'pt-BR'): string => {
  return date.toLocaleDateString(locale, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

const getDateAdjustedForTimezone = (dateInput: Date | string): Date => {
  if (typeof dateInput === 'string') {
    // Split the date string to get year, month, and day parts
    const parts = dateInput.split('-').map((part) => parseInt(part, 10))
    // Create a new Date object using the local timezone
    // Note: Month is 0-indexed, so subtract 1 from the month part
    const date = new Date(parts[0], parts[1] - 1, parts[2])
    return date
  } else {
    // If dateInput is already a Date object, return it directly
    return dateInput
  }
}

export interface DateRange {
  from: Date
  to: Date | undefined
}

// Define presets
export const PRESETS = [
  { name: 'today', label: 'Hoje' },
  { name: 'yesterday', label: 'Ontem' },
  { name: 'last7', label: 'Últimos 7 dias' },
  { name: 'last30', label: 'Últimos 30 dias' },
  { name: 'thisWeek', label: 'Esta semana' },
  { name: 'lastWeek', label: 'Semana passada' },
  { name: 'thisMonth', label: 'Este mês' },
  { name: 'lastMonth', label: 'Mês passado' },
  { name: 'last3Months', label: 'Últimos 3 meses' },
  { name: 'last6Months', label: 'Últimos 6 meses' },
  { name: 'last12Months', label: 'Últimos 12 meses' },
  { name: 'thisYear', label: 'Este ano' },
] as const

export type DateRangePresetName = (typeof PRESETS)[number]['name']

export const isDateRangePreset = (
  value: unknown,
): value is DateRangePresetName =>
  PRESETS.some((preset) => preset.name === value)

/** Returns the date range of a preset, computed relative to today */
export const getPresetRange = (presetName: DateRangePresetName): DateRange => {
  const from = new Date()
  const to = new Date()
  const first = from.getDate() - from.getDay()

  switch (presetName) {
    case 'today':
      break
    case 'yesterday':
      from.setDate(from.getDate() - 1)
      to.setDate(to.getDate() - 1)
      break
    case 'last7':
      from.setDate(from.getDate() - 6)
      break
    case 'last30':
      from.setDate(from.getDate() - 29)
      break
    case 'thisWeek':
      from.setDate(first)
      break
    case 'lastWeek':
      from.setDate(from.getDate() - 7 - from.getDay())
      to.setDate(to.getDate() - to.getDay() - 1)
      break
    case 'thisMonth':
      from.setDate(1)
      break
    case 'lastMonth':
      from.setDate(1)
      from.setMonth(from.getMonth() - 1)
      to.setDate(0)
      break
    case 'last3Months':
      from.setTime(addDays(subMonths(to, 3), 1).getTime())
      break
    case 'last6Months':
      from.setTime(addDays(subMonths(to, 6), 1).getTime())
      break
    case 'last12Months':
      from.setTime(addDays(subYears(to, 1), 1).getTime())
      break
    case 'thisYear':
      from.setMonth(0, 1)
      break
  }

  from.setHours(0, 0, 0, 0)
  to.setHours(23, 59, 59, 999)

  return { from, to }
}

/** Finds the preset whose range matches the given range (ignoring time) */
export const findMatchingPreset = (
  range: DateRange,
): DateRangePresetName | undefined => {
  const sameDay = (a?: Date, b?: Date): boolean =>
    !!a && !!b && differenceInCalendarDays(a, b) === 0

  return PRESETS.find((preset) => {
    const presetRange = getPresetRange(preset.name)
    return (
      sameDay(range.from, presetRange.from) &&
      sameDay(range.to ?? range.from, presetRange.to)
    )
  })?.name
}

/** The DateRangePicker component allows a user to select a range of dates */
export const DateRangePicker: FC<DateRangePickerProps> & {
  filePath: string
} = ({
  initialDateFrom = new Date(new Date().setHours(0, 0, 0, 0)),
  initialDateTo,
  initialCompareFrom,
  initialCompareTo,
  onUpdate,
  align = 'end',
  locale = 'pt-BR',
  showCompare = true,
  maxDays = MAX_DATE_RANGE_DAYS,
}): JSX.Element => {
  const [isOpen, setIsOpen] = useState(false)

  const [range, setRange] = useState<DateRange>({
    from: getDateAdjustedForTimezone(initialDateFrom),
    to: initialDateTo
      ? getDateAdjustedForTimezone(initialDateTo)
      : getDateAdjustedForTimezone(initialDateFrom),
  })
  const [rangeCompare, setRangeCompare] = useState<DateRange | undefined>(
    initialCompareFrom
      ? {
          from: new Date(new Date(initialCompareFrom).setHours(0, 0, 0, 0)),
          to: initialCompareTo
            ? new Date(new Date(initialCompareTo).setHours(0, 0, 0, 0))
            : new Date(new Date(initialCompareFrom).setHours(0, 0, 0, 0)),
        }
      : undefined,
  )

  // Refs to store the values of range and rangeCompare when the date picker is opened
  const openedRangeRef = useRef<DateRange | undefined>()
  const openedRangeCompareRef = useRef<DateRange | undefined>()

  const selectedPreset = findMatchingPreset(range)

  const rangeDays = differenceInCalendarDays(range.to ?? range.from, range.from)
  const isRangeTooLarge = rangeDays > maxDays

  const [isSmallScreen, setIsSmallScreen] = useState(
    typeof window !== 'undefined' ? window.innerWidth < 960 : false,
  )

  useEffect(() => {
    const handleResize = (): void => {
      setIsSmallScreen(window.innerWidth < 960)
    }

    window.addEventListener('resize', handleResize)

    // Clean up event listener on unmount
    return () => {
      window.removeEventListener('resize', handleResize)
    }
  }, [])

  const setPreset = (preset: DateRangePresetName): void => {
    const range = getPresetRange(preset)
    setRange(range)
    if (rangeCompare) {
      const rangeCompare = {
        from: new Date(
          range.from.getFullYear() - 1,
          range.from.getMonth(),
          range.from.getDate(),
        ),
        to: range.to
          ? new Date(
              range.to.getFullYear() - 1,
              range.to.getMonth(),
              range.to.getDate(),
            )
          : undefined,
      }
      setRangeCompare(rangeCompare)
    }
  }

  const resetValues = (): void => {
    setRange({
      from:
        typeof initialDateFrom === 'string'
          ? getDateAdjustedForTimezone(initialDateFrom)
          : initialDateFrom,
      to: initialDateTo
        ? typeof initialDateTo === 'string'
          ? getDateAdjustedForTimezone(initialDateTo)
          : initialDateTo
        : typeof initialDateFrom === 'string'
          ? getDateAdjustedForTimezone(initialDateFrom)
          : initialDateFrom,
    })
    setRangeCompare(
      initialCompareFrom
        ? {
            from:
              typeof initialCompareFrom === 'string'
                ? getDateAdjustedForTimezone(initialCompareFrom)
                : initialCompareFrom,
            to: initialCompareTo
              ? typeof initialCompareTo === 'string'
                ? getDateAdjustedForTimezone(initialCompareTo)
                : initialCompareTo
              : typeof initialCompareFrom === 'string'
                ? getDateAdjustedForTimezone(initialCompareFrom)
                : initialCompareFrom,
          }
        : undefined,
    )
  }

  // Keep the picker in sync when the applied filter changes outside of it
  // (e.g. a saved filter restored after the first render)
  const initialFromTime = initialDateFrom
    ? getDateAdjustedForTimezone(initialDateFrom).getTime()
    : undefined
  const initialToTime = initialDateTo
    ? getDateAdjustedForTimezone(initialDateTo).getTime()
    : undefined

  useEffect(() => {
    if (!isOpen) resetValues()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialFromTime, initialToTime])

  const PresetButton = ({
    preset,
    label,
    isSelected,
  }: {
    preset: DateRangePresetName
    label: string
    isSelected: boolean
  }): JSX.Element => (
    <Button
      className={cn(isSelected && 'pointer-events-none')}
      variant="ghost"
      onClick={() => {
        setPreset(preset)
      }}
    >
      <>
        <span className={cn('pr-2 opacity-0', isSelected && 'opacity-70')}>
          <CheckIcon width={18} height={18} />
        </span>
        {label}
      </>
    </Button>
  )

  // Helper function to check if two date ranges are equal
  const areRangesEqual = (a?: DateRange, b?: DateRange): boolean => {
    if (!a || !b) return a === b // If either is undefined, return true if both are undefined
    return (
      a.from.getTime() === b.from.getTime() &&
      (!a.to || !b.to || a.to.getTime() === b.to.getTime())
    )
  }

  useEffect(() => {
    if (isOpen) {
      openedRangeRef.current = range
      openedRangeCompareRef.current = rangeCompare
    }
  }, [isOpen])

  return (
    <Popover
      modal={true}
      open={isOpen}
      onOpenChange={(open: boolean) => {
        if (!open) {
          resetValues()
        }
        setIsOpen(open)
      }}
    >
      <PopoverTrigger asChild>
        <Button size={'lg'} variant="outline">
          <div className="text-right">
            <div className="py-1">
              <div>{`${formatDate(range.from, locale)}${
                range.to != null ? ' - ' + formatDate(range.to, locale) : ''
              }`}</div>
            </div>
            {rangeCompare != null && (
              <div className="-mt-1 text-xs opacity-60">
                <>
                  vs. {formatDate(rangeCompare.from, locale)}
                  {rangeCompare.to != null
                    ? ` - ${formatDate(rangeCompare.to, locale)}`
                    : ''}
                </>
              </div>
            )}
          </div>
          <div className="-mr-2 scale-125 pl-1 opacity-60">
            {isOpen ? (
              <ChevronUpIcon width={24} />
            ) : (
              <ChevronDownIcon width={24} />
            )}
          </div>
        </Button>
      </PopoverTrigger>
      <PopoverContent align={align} className="w-auto">
        <div className="flex py-2">
          <div className="flex">
            <div className="flex flex-col">
              <div className="flex flex-col items-center justify-end gap-2 px-3 pb-4 lg:flex-row lg:items-start lg:pb-0">
                {showCompare && (
                  <div className="flex items-center space-x-2 py-1 pr-4">
                    <Switch
                      defaultChecked={Boolean(rangeCompare)}
                      onCheckedChange={(checked: boolean) => {
                        if (checked) {
                          if (!range.to) {
                            setRange({
                              from: range.from,
                              to: range.from,
                            })
                          }
                          setRangeCompare({
                            from: new Date(
                              range.from.getFullYear(),
                              range.from.getMonth(),
                              range.from.getDate() - 365,
                            ),
                            to: range.to
                              ? new Date(
                                  range.to.getFullYear() - 1,
                                  range.to.getMonth(),
                                  range.to.getDate(),
                                )
                              : new Date(
                                  range.from.getFullYear() - 1,
                                  range.from.getMonth(),
                                  range.from.getDate(),
                                ),
                          })
                        } else {
                          setRangeCompare(undefined)
                        }
                      }}
                      id="compare-mode"
                    />
                    <Label htmlFor="compare-mode">Comparar</Label>
                  </div>
                )}
                <div className="flex flex-col gap-2">
                  <div className="flex gap-2">
                    <DateInput
                      value={range.from}
                      onChange={(date) => {
                        const toDate =
                          range.to == null || date > range.to ? date : range.to
                        setRange((prevRange) => ({
                          ...prevRange,
                          from: date,
                          to: toDate,
                        }))
                      }}
                    />
                    <div className="py-1">-</div>
                    <DateInput
                      value={range.to}
                      onChange={(date) => {
                        const fromDate = date < range.from ? date : range.from
                        setRange((prevRange) => ({
                          ...prevRange,
                          from: fromDate,
                          to: date,
                        }))
                      }}
                    />
                  </div>
                  {rangeCompare != null && (
                    <div className="flex gap-2">
                      <DateInput
                        value={rangeCompare?.from}
                        onChange={(date) => {
                          if (rangeCompare) {
                            const compareToDate =
                              rangeCompare.to == null || date > rangeCompare.to
                                ? date
                                : rangeCompare.to
                            setRangeCompare((prevRangeCompare) => ({
                              ...prevRangeCompare,
                              from: date,
                              to: compareToDate,
                            }))
                          } else {
                            setRangeCompare({
                              from: date,
                              to: new Date(),
                            })
                          }
                        }}
                      />
                      <div className="py-1">-</div>
                      <DateInput
                        value={rangeCompare?.to}
                        onChange={(date) => {
                          if (rangeCompare && rangeCompare.from) {
                            const compareFromDate =
                              date < rangeCompare.from
                                ? date
                                : rangeCompare.from
                            setRangeCompare({
                              ...rangeCompare,
                              from: compareFromDate,
                              to: date,
                            })
                          }
                        }}
                      />
                    </div>
                  )}
                </div>
              </div>
              {isSmallScreen && (
                <Select
                  value={selectedPreset ?? ''}
                  onValueChange={(value) => {
                    if (isDateRangePreset(value)) setPreset(value)
                  }}
                >
                  <SelectTrigger className="mx-auto mb-2 w-[180px]">
                    <SelectValue placeholder="Períodos..." />
                  </SelectTrigger>
                  <SelectContent>
                    {PRESETS.map((preset) => (
                      <SelectItem key={preset.name} value={preset.name}>
                        {preset.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
              <div>
                <Calendar
                  mode="range"
                  locale={ptBR}
                  onSelect={(value: { from?: Date; to?: Date } | undefined) => {
                    if (value?.from != null) {
                      setRange({ from: value.from, to: value?.to })
                    }
                  }}
                  selected={range}
                  numberOfMonths={isSmallScreen ? 1 : 2}
                  defaultMonth={(() => {
                    // Show the month of the selected end date (and the one before it)
                    const end = range.to ?? range.from
                    return new Date(
                      end.getFullYear(),
                      end.getMonth() - (isSmallScreen ? 0 : 1),
                      1,
                    )
                  })()}
                />
              </div>
              {isRangeTooLarge && (
                <p className="px-3 text-sm text-destructive">
                  O intervalo máximo de pesquisa é de {MAX_DATE_RANGE_LABEL}.
                  Selecione um período menor.
                </p>
              )}
            </div>
          </div>
          {!isSmallScreen && (
            <div className="flex flex-col items-end gap-1 pb-6 pl-6 pr-2">
              <div className="flex w-full flex-col items-end gap-1 pb-6 pl-6 pr-2">
                {PRESETS.map((preset) => (
                  <PresetButton
                    key={preset.name}
                    preset={preset.name}
                    label={preset.label}
                    isSelected={selectedPreset === preset.name}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
        <div className="flex justify-end gap-2 py-2 pr-4">
          <Button
            onClick={() => {
              setIsOpen(false)
              resetValues()
            }}
            variant="ghost"
          >
            Cancelar
          </Button>
          <Button
            disabled={isRangeTooLarge}
            onClick={() => {
              // A range with only the start date selected means a single day
              const appliedRange: DateRange = {
                from: range.from,
                to: range.to ?? range.from,
              }
              setRange(appliedRange)
              setIsOpen(false)
              if (
                !areRangesEqual(appliedRange, openedRangeRef.current) ||
                !areRangesEqual(rangeCompare, openedRangeCompareRef.current)
              ) {
                onUpdate?.({
                  range: appliedRange,
                  rangeCompare,
                  preset: findMatchingPreset(appliedRange),
                })
              }
            }}
          >
            Atualizar
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}

DateRangePicker.displayName = 'DateRangePicker'
DateRangePicker.filePath =
  'libs/shared/ui-kit/src/lib/date-range-picker/date-range-picker.tsx'
