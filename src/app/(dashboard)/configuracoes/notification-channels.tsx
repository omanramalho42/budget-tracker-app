'use client'

import { useTranslations } from 'next-intl'
import { useState, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { achievementsKey } from '@/components/achievements/use-achievements'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import type { AlertLanguage, AlertLanguageOption } from '@/lib/alert-languages'
import {
  saveBudgetChannels,
  saveDailyExpensePreference,
  saveHabitAlerts,
  saveNewsEmailPreference,
} from '../_actions/settings'
import { AlertLanguageSelect } from './alert-language-select'
import { PushToggle } from './push-toggle'

type Channel = { enabled: boolean; ready: boolean; detail: string }

export function NotificationChannels({
  pushKey,
  email,
  sms,
  whatsapp,
  dailyExpenses,
  newsEmails,
  habitAlerts,
  language,
  appLanguage,
  languages,
  children,
}: {
  pushKey?: string
  email: Channel
  sms: Channel
  whatsapp: Channel
  dailyExpenses: boolean
  newsEmails: boolean
  habitAlerts: boolean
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
  const client = useQueryClient()
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('pushEmailSmsAndWhatsapp')}</CardTitle>
        <CardDescription>{t('chooseHowToGetNewBudget')}</CardDescription>
      </CardHeader>
      <CardContent>
        <form
          className="space-y-4"
          onSubmit={async (event) => {
            event.preventDefault()
            setSaving(true)
            try {
              await saveBudgetChannels(values)
              client.invalidateQueries({ queryKey: achievementsKey })
              toast.success(t('notificationPreferencesSaved'))
            } catch {
              toast.error(t('couldntSaveCheckYourVerifiedContacts'))
            } finally {
              setSaving(false)
            }
          }}
        >
          <PushToggle publicKey={pushKey} />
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
        <PreferenceToggle
          initial={dailyExpenses}
          save={saveDailyExpensePreference}
          label={t('dailySummary')}
          hint={t('dailySummaryHint')}
          on={t('dailySummaryOn')}
          off={t('dailySummaryOff')}
          failed={t('couldntSaveDailySummary')}
        />
        <PreferenceToggle
          initial={newsEmails}
          save={saveNewsEmailPreference}
          label={t('newsEmails')}
          hint={t('newsEmailsHint')}
          on={t('newsEmailsOn')}
          off={t('newsEmailsOff')}
          failed={t('newsEmailsFailed')}
        />
        <PreferenceToggle
          initial={habitAlerts}
          save={saveHabitAlerts}
          label={t('habitAlerts')}
          hint={t('habitAlertsHint')}
          on={t('habitAlertsOn')}
          off={t('habitAlertsOff')}
          failed={t('couldntSaveHabitAlerts')}
        />
        {children}
      </CardContent>
    </Card>
  )
}

/** Preferência salva no próprio toque, sem o botão do formulário. */
function PreferenceToggle({
  initial,
  save,
  label,
  hint,
  on,
  off,
  failed,
}: {
  initial: boolean
  save: (enabled: boolean) => Promise<void>
  label: string
  hint: string
  on: string
  off: string
  failed: string
}) {
  const [enabled, setEnabled] = useState(initial)
  const [saving, setSaving] = useState(false)
  return (
    <label className="mt-5 flex items-start gap-3 border-t pt-5 text-sm">
      <input
        type="checkbox"
        className="mt-1"
        checked={enabled}
        disabled={saving}
        onChange={async (event) => {
          const next = event.target.checked
          setSaving(true)
          try {
            await save(next)
            setEnabled(next)
            toast.success(next ? on : off)
          } catch {
            toast.error(failed)
          } finally {
            setSaving(false)
          }
        }}
      />
      <span>
        <strong>{label}</strong>
        <span className="block text-muted-foreground">{hint}</span>
      </span>
    </label>
  )
}
