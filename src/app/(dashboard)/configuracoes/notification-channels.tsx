'use client'

import { useTranslations } from 'next-intl'
import { useState } from 'react'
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
import { saveBudgetChannels } from '../_actions/settings'
import { AlertLanguageSelect } from './alert-language-select'

type Channel = { enabled: boolean; ready: boolean; detail: string }

export function NotificationChannels({
  email,
  sms,
  whatsapp,
  language,
  appLanguage,
  languages,
}: {
  email: Channel
  sms: Channel
  whatsapp: Channel
  language: AlertLanguage | null
  appLanguage: AlertLanguage
  languages: AlertLanguageOption[]
}) {
  const t = useTranslations('NotificationChannels')
  const [values, setValues] = useState({
    email: email.enabled,
    sms: sms.enabled,
    whatsapp: whatsapp.enabled,
    language,
  })
  const [saving, setSaving] = useState(false)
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
      </CardContent>
    </Card>
  )
}
