'use client'

import { useLocale, useTranslations } from 'next-intl'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'

import { GetTestCall, saveReminderCalls, testCall } from '../_actions/settings'
import { PhoneGuide } from './phone-guide'

const STATUS = {
  calling: 'calling',
  answered: 'answered',
  missed: 'missed',
  failed: 'callFailed',
} as const

export function ReminderCalls({
  enabled: saved,
  available,
  access,
  phone,
  caller,
  credits,
  lastCall,
}: {
  enabled: boolean
  /** Falso enquanto o número de telefone não está configurado no servidor. */
  available: boolean
  access: 'admin' | 'deluxe' | null
  phone: string | null
  /** Número que aparece na tela de quem recebe. */
  caller: string | null
  credits: number
  lastCall: {
    status: string
    error: string | null
    at: string
    providerInviteFailed: boolean
  } | null
}) {
  const t = useTranslations('ReminderCalls')
  const locale = useLocale()
  const [enabled, setEnabled] = useState(saved)
  const [busy, setBusy] = useState(false)
  const [guide, setGuide] = useState(false)
  const [testMinute, setTestMinute] = useState<string>()
  const [testResult, setTestResult] =
    useState<Awaited<ReturnType<typeof GetTestCall>>>(null)
  const [testTimedOut, setTestTimedOut] = useState(false)
  const ready = available && Boolean(access && phone)
  const testing = testMinute !== undefined
  const displayedCall = testResult ?? lastCall

  useEffect(() => {
    if (!testMinute) return
    let active = true
    let timer: ReturnType<typeof setTimeout>
    const deadline = Date.now() + 100_000
    const poll = async () => {
      const call = await GetTestCall(testMinute).catch(() => null)
      if (!active) return
      if (call) {
        setTestResult(call)
        if (call.status !== 'calling') {
          setTestMinute(undefined)
          return
        }
      }
      if (Date.now() >= deadline) {
        setTestTimedOut(true)
        setTestMinute(undefined)
        return
      }
      timer = setTimeout(poll, 3_000)
    }
    timer = setTimeout(poll, 0)
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [testMinute])

  async function requestTest() {
    setTestTimedOut(false)
    await run(
      async () => {
        const { minute } = await testCall()
        setTestResult(null)
        setTestMinute(minute)
      },
      t('testRequested'),
      t('testFailed'),
    )
  }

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

  return (
    <div className="mt-5 space-y-3 border-t pt-5 text-sm">
      <label className="flex items-start gap-3">
        <input
          type="checkbox"
          className="mt-1"
          checked={enabled}
          // quem perdeu o plano ainda pode desativar
          disabled={busy || (!ready && !enabled)}
          onChange={async (event) => {
            const next = event.target.checked
            if (
              await run(
                () => saveReminderCalls(next),
                t(next ? 'on' : 'off'),
                t('failed'),
              )
            )
              setEnabled(next)
          }}
        />
        <span>
          <span className="flex flex-wrap items-center gap-2">
            <strong>{t('title')}</strong>
            {!available && (
              <Badge
                variant="outline"
                className="border-0 bg-amber-500/15 text-amber-700 dark:text-amber-300"
              >
                {t('maintenance')}
              </Badge>
            )}
          </span>
          <span className="block text-muted-foreground">{t('hint')}</span>
          <span className="mt-1 block text-muted-foreground">
            {!available
              ? t('maintenanceHint')
              : !access
                ? t('needsPlan')
                : !phone
                  ? t('needsPhone')
                  : access === 'admin'
                    ? t('detailsAdmin', { phone })
                    : t('details', { phone, credits })}
          </span>
        </span>
      </label>
      {available && !access && (
        <Button size="sm" variant="outline" asChild>
          <Link href="/planos">{t('seePlans')}</Link>
        </Button>
      )}
      {ready && access === 'admin' && (
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={busy || testing}
          onClick={requestTest}
        >
          {testing ? t(testResult ? 'testing' : 'testQueued') : t('test')}
        </Button>
      )}
      {testTimedOut && (
        <p role="status" className="text-sm text-muted-foreground">
          {t('testNoUpdate')}
        </p>
      )}
      {displayedCall && (!testing || testResult) && (
        <div role="status" className="space-y-1 text-xs text-muted-foreground">
          <p>
            {t('last', {
              date: new Intl.DateTimeFormat(locale, {
                dateStyle: 'short',
                timeStyle: 'short',
              }).format(new Date(displayedCall.at)),
              status: t(
                STATUS[displayedCall.status as keyof typeof STATUS] ??
                  'callFailed',
              ),
            })}
            {displayedCall.error && ` (${displayedCall.error})`}
          </p>
          {displayedCall.providerInviteFailed && (
            <p>{t('providerInviteFailed')}</p>
          )}
        </div>
      )}
      {ready && caller && (
        <>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => setGuide(true)}
          >
            {t('phoneGuide')}
          </Button>
          <PhoneGuide
            about="call"
            caller={caller}
            open={guide}
            onOpenChange={setGuide}
          />
        </>
      )}
    </div>
  )
}
