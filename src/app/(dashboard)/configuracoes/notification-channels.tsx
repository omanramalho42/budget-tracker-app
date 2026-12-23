'use client'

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
import { saveBudgetChannels, saveDailyExpensePreference } from '../_actions/settings'

type Channel = { enabled: boolean; ready: boolean; detail: string }

export function NotificationChannels({
  email,
  sms,
  whatsapp,
  dailyExpenses,
}: {
  email: Channel
  sms: Channel
  whatsapp: Channel
  dailyExpenses: boolean
}) {
  const [values, setValues] = useState({
    email: email.enabled,
    sms: sms.enabled,
    whatsapp: whatsapp.enabled,
  })
  const [saving, setSaving] = useState(false)
  const [summaryEnabled, setSummaryEnabled] = useState(dailyExpenses)
  const [savingSummary, setSavingSummary] = useState(false)
  return (
    <Card>
      <CardHeader>
        <CardTitle>E-mail, SMS e WhatsApp</CardTitle>
        <CardDescription>
          Escolha como receber novos alertas de orçamento além do push.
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
              toast.success('Preferências de notificação salvas.')
            } catch {
              toast.error(
                'Não foi possível salvar. Confira os contatos verificados e a configuração dos canais.',
              )
            } finally {
              setSaving(false)
            }
          }}
        >
          {(
            [
              ['email', 'E-mail', email],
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
          <Button type="submit" variant="outline" disabled={saving}>
            {saving ? 'Salvando…' : 'Salvar preferências'}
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
                toast.success(enabled ? 'Resumo diário ativado.' : 'Resumo diário desativado.')
              } catch {
                toast.error('Não foi possível salvar a preferência do resumo diário.')
              } finally {
                setSavingSummary(false)
              }
            }}
          />
          <span>
            <strong>Resumo diário de gastos</strong>
            <span className="block text-muted-foreground">
              Receba às 8h, no horário de Fortaleza, o total de despesas do dia anterior.
            </span>
          </span>
        </label>
      </CardContent>
    </Card>
  )
}
