'use client'

import { useTranslations } from 'next-intl'
import { useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import type { AlertLanguage, AlertLanguageOption } from '@/lib/alert-languages'
import { saveBudgetChannels, saveDailyExpensePreference } from '../_actions/settings'
import { AlertLanguageSelect } from './alert-language-select'

type Channel = { enabled: boolean; ready: boolean; detail: string }

export function NotificationChannels({
  email,
  sms,
  whatsapp,
  dailyExpenses,
  language,
  appLanguage,
  languages,
  children,
}: {
  email: Channel
  sms: Channel
  whatsapp: Channel
  dailyExpenses: boolean
  language: AlertLanguage | null
  appLanguage: AlertLanguage
  languages: AlertLanguageOption[]
  children?: ReactNode
}) {
  const t = useTranslations('NotificationChannels')
  const [values, setValues] = useState({
    email: email.enabled,
    sms: sms.enabled,
    whatsapp: whatsapp.enabled,
    language,
  })
  const [saving, setSaving] = useState(false)
  const [summaryEnabled, setSummaryEnabled] = useState(dailyExpenses)
  const [savingSummary, setSavingSummary] = useState(false)
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('emailSmsAndWhatsapp')}</CardTitle>
        <CardDescription>
          {t('chooseHowToGetNewBudget')}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form
          className="space-y-4"
          onSubmit={async (event) => {
            event.preventDefault()
            setSaving(true)
            try {
              await saveBudgetChannels(values)
              toast.success(t('notificationPreferencesSaved'))
            } catch {
              toast.error(
                t('couldntSaveCheckYourVerifiedContacts'),
              )
            } finally {
              setSaving(false)
            }
          }}
        >
          {(
            [
              ['email', t('email'), email],
              ['sms', 'SMS', sms],
              ['whatsapp', 'WhatsApp', whatsapp],
            ] as const
          ).map(([key, label, channel]) => (
            <label key={key} className="flex items-start gap-3 text-sm">
              <input
                type="checkbox"
                className="mt-1"
                checked={values[key]}
                disabled={saving || (!channel.ready && !values[key])}
                onChange={(event) =>
                  setValues({ ...values, [key]: event.target.checked })
                }
              />
              <span>
                <strong>{label}</strong>
                <span className="block text-muted-foreground">
                  {channel.detail}
                </span>
              </span>
            </label>
          ))}
          <AlertLanguageSelect
            value={values.language}
            appLanguage={appLanguage}
            options={languages}
            disabled={saving}
            onChange={(next) => setValues({ ...values, language: next })}
          />
          <Button type="submit" variant="outline" disabled={saving}>
            {saving ? t('saving') : t('savePreferences')}
          </Button>
        </form>
        <label className="mt-5 flex items-start gap-3 border-t pt-5 text-sm">
          <input
            type="checkbox"
            className="mt-1"
            checked={summaryEnabled}
            disabled={savingSummary}
            onChange={async (event) => {
              const enabled = event.target.checked
              setSavingSummary(true)
              try {
                await saveDailyExpensePreference(enabled)
                setSummaryEnabled(enabled)
                toast.success(enabled ? t('dailySummaryOn') : t('dailySummaryOff'))
              } catch {
                toast.error(t('couldntSaveDailySummary'))
              } finally {
                setSavingSummary(false)
              }
            }}
          />
          <span>
            <strong>{t('dailySummary')}</strong>
            <span className="block text-muted-foreground">
              {t('dailySummaryHint')}
            </span>
          </span>
        </label>
        {children}
      </CardContent>
    </Card>
  )
}
