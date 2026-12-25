'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useState } from 'react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { Toggle } from '@/components/ui/toggle'

import { saveNightCalls, testCall } from '../_actions/settings'

const WEEK = [0, 1, 2, 3, 4, 5, 6]
const WEEKS_PER_MONTH = 52 / 12

/** Em que noites o Monny liga para saber como foi o dia. */
export function NightCalls({
  days: saved,
  credits,
}: {
  days: number[]
  /** Por ligação atendida; nulo para o admin, que não gasta e pode testar. */
  credits: number | null
}) {
  const t = useTranslations('NightCalls')
  const locale = useLocale()
  const [days, setDays] = useState(saved)
  const [busy, setBusy] = useState(false)
  // 4 de janeiro de 2026 foi um domingo
  const dayName = (day: number, weekday: 'short' | 'long') =>
    new Intl.DateTimeFormat(locale, { weekday, timeZone: 'UTC' }).format(
      new Date(Date.UTC(2026, 0, 4 + day)),
    )

  async function run(
    action: () => Promise<unknown>,
    success: string,
    failure: string,
  ) {
    setBusy(true)
    try {
      await action()
      toast.success(success)
      return true
    } catch {
      toast.error(failure)
      return false
    } finally {
      setBusy(false)
    }
  }

  async function choose(day: number, on: boolean) {
    const next = on ? [...days, day] : days.filter((other) => other !== day)
    if (
      await run(
        () => saveNightCalls(next),
        t(next.length ? 'saved' : 'off'),
        t('failed'),
      )
    )
      setDays(next)
  }

  return (
    <div className="mt-5 space-y-3 border-t pt-5 text-sm">
      <div>
        <strong id="night-calls">{t('title')}</strong>
        <p className="text-muted-foreground">{t('hint')}</p>
      </div>
      <div
        role="group"
        aria-labelledby="night-calls"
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
            onPressedChange={(on) => choose(day, on)}
          >
            {dayName(day, 'short').replace('.', '')}
          </Toggle>
        ))}
      </div>
      <p className="text-muted-foreground">
        {credits === null
          ? t('costAdmin')
          : days.length
            ? t('costMonth', {
                credits,
                total: Math.round(days.length * WEEKS_PER_MONTH * credits),
              })
            : t('cost', { credits })}
      </p>
      {credits === null && (
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={busy}
          onClick={() =>
            run(() => testCall('night'), t('testRequested'), t('testFailed'))
          }
        >
          {t('test')}
        </Button>
      )}
    </div>
  )
}
