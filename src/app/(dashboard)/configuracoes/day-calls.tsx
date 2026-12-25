'use client'

import { useLocale, useTranslations } from 'next-intl'
import Link from 'next/link'
import { useState } from 'react'
import { toast } from 'sonner'

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Toggle } from '@/components/ui/toggle'
import { plans } from '@/lib/plan-catalog'
import { formatHour, REMINDER_HOURS } from '@/lib/reminders'

import { saveDayCalls } from '../_actions/settings'

const WEEK = [0, 1, 2, 3, 4, 5, 6]

/** Em que dias e a que horas o Monny liga para conversar sobre o dia. */
export function DayCalls({
  days: savedDays,
  hour: savedHour,
  credits,
}: {
  days: number[]
  hour: number
  /** Por ligação atendida; nulo para o admin, que não gasta. */
  credits: number | null
}) {
  const t = useTranslations('DayCalls')
  const locale = useLocale()
  const [days, setDays] = useState(savedDays)
  const [hour, setHour] = useState(savedHour)
  const [busy, setBusy] = useState(false)
  // 4 de janeiro de 2026 foi um domingo
  const dayName = (day: number, weekday: 'short' | 'long') =>
    new Intl.DateTimeFormat(locale, { weekday, timeZone: 'UTC' }).format(
      new Date(Date.UTC(2026, 0, 4 + day)),
    )

  async function save(nextDays: number[], nextHour: number) {
    setBusy(true)
    try {
      await saveDayCalls(nextDays, nextHour)
      setDays(nextDays)
      setHour(nextHour)
      toast.success(t(nextDays.length ? 'saved' : 'off'))
    } catch {
      toast.error(t('failed'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mt-5 space-y-3 border-t pt-5 text-sm">
      <div>
        <strong id="day-calls">{t('title')}</strong>
        <p className="text-muted-foreground">{t('hint')}</p>
      </div>
      <div
        role="group"
        aria-labelledby="day-calls"
        className="flex flex-wrap gap-2"
      >
        {WEEK.map((day) => (
          <Toggle
            key={day}
            variant="outline"
            className="h-11 min-w-11 px-2 data-[state=on]:border-primary data-[state=on]:bg-primary data-[state=on]:text-primary-foreground"
            aria-label={dayName(day, 'long')}
            pressed={days.includes(day)}
            disabled={busy}
            onPressedChange={(on) =>
              save(
                on ? [...days, day] : days.filter((other) => other !== day),
                hour,
              )
            }
          >
            {dayName(day, 'short').replace('.', '')}
          </Toggle>
        ))}
      </div>
      <div className="flex items-center gap-3">
        <span id="day-calls-hour">{t('hour')}</span>
        <Select
          value={String(hour)}
          disabled={busy}
          onValueChange={(value) => save(days, Number(value))}
        >
          <SelectTrigger aria-labelledby="day-calls-hour" className="h-11 w-28">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {REMINDER_HOURS.map((value) => (
              <SelectItem key={value} value={String(value)}>
                {formatHour(value)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <p className="text-muted-foreground">
        {credits === null
          ? t('costAdmin')
          : t('cost', {
              credits,
              plan: plans.DELUXE.credits,
              calls: Math.floor(plans.DELUXE.credits / credits),
            })}
      </p>
      <p className="text-muted-foreground">
        {t.rich('tryNow', {
          link: (chunks) => (
            <Link
              href="/assistente#monny-me-liga"
              className="font-medium text-primary hover:underline"
            >
              {chunks}
            </Link>
          ),
        })}
      </p>
    </div>
  )
}
