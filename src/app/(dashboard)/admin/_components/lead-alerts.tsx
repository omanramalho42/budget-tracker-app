'use client'

import { useState, type ReactNode } from 'react'
import { useTranslations } from 'next-intl'
import { toast } from 'sonner'

import { Card, CardContent } from '@/components/ui/card'

import { saveLeadAlerts } from '../../_actions/settings'

/** Como o admin fica sabendo dos leads. Os canais são os da conta dele. */
export function LeadAlerts({
  enabled: saved,
  children,
}: {
  enabled: boolean
  children: ReactNode
}) {
  const t = useTranslations('LeadAlerts')
  const [enabled, setEnabled] = useState(saved)
  const [saving, setSaving] = useState(false)

  async function change(next: boolean) {
    setSaving(true)
    try {
      await saveLeadAlerts(next)
      setEnabled(next)
      toast.success(t(next ? 'turnedOn' : 'turnedOff'))
    } catch {
      toast.error(t('failed'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <section
      id="avisos"
      aria-labelledby="avisos-titulo"
      className="scroll-mt-24 space-y-4"
    >
      <div>
        <h2 id="avisos-titulo" className="text-xl font-semibold">
          {t('title')}
        </h2>
        <p className="text-sm text-muted-foreground">{t('text')}</p>
      </div>
      <Card>
        <CardContent className="pt-6">
          <label className="flex items-start gap-3 text-sm">
            <input
              type="checkbox"
              className="mt-1 accent-violet-600"
              checked={enabled}
              disabled={saving}
              onChange={(event) => change(event.target.checked)}
            />
            <span>
              <strong>{t('newLeads')}</strong>
              <span className="block text-muted-foreground">
                {t('newLeadsHint')}
              </span>
            </span>
          </label>
        </CardContent>
      </Card>
      <div className="grid items-start gap-4 md:grid-cols-2">{children}</div>
    </section>
  )
}
