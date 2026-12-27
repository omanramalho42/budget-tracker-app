'use client'

import { useEffect, useState } from 'react'
import { useTheme } from 'next-themes'
import { useTranslations } from 'next-intl'
import { toast } from 'sonner'
import { saveAppearance } from '@/app/(dashboard)/_actions/settings'

const colors = [
  { value: 'purple', swatch: 'bg-violet-500' },
  { value: 'red', swatch: 'bg-red-500' },
  { value: 'green', swatch: 'bg-green-500' },
  { value: 'blue', swatch: 'bg-blue-500' },
  { value: 'orange', swatch: 'bg-orange-500' },
] as const

type Accent = (typeof colors)[number]['value']

export function AppearanceSettings({
  themeMode,
  accentColor,
}: {
  themeMode: string
  accentColor: string
}) {
  const t = useTranslations('SettingsPage')
  const { theme, setTheme } = useTheme()
  const [mounted, setMounted] = useState(false)
  const [accent, setAccent] = useState<Accent>(accentColor as Accent)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  async function update(nextTheme: string, value: Accent) {
    const previousTheme = theme ?? themeMode
    const previousAccent = accent
    setAccent(value)
    document.documentElement.dataset.accent = value
    setTheme(nextTheme)
    setSaving(true)
    try {
      await saveAppearance({ themeMode: nextTheme, accentColor: value })
    } catch {
      setAccent(previousAccent)
      document.documentElement.dataset.accent = previousAccent
      setTheme(previousTheme)
      toast.error(t('appearanceFailed'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <section
      aria-labelledby="appearance-title"
      className="rounded-2xl border bg-card p-4 sm:p-6"
    >
      <h2 id="appearance-title" className="text-lg font-semibold">
        {t('appearance')}
      </h2>
      <div className="mt-5 space-y-5">
        <fieldset>
          <legend className="mb-2 text-sm font-medium">{t('theme')}</legend>
          <div className="flex flex-wrap gap-2">
            {(['light', 'dark', 'system'] as const).map((option) => (
              <button
                key={option}
                type="button"
                disabled={!mounted || saving}
                aria-pressed={mounted && (theme ?? themeMode) === option}
                onClick={() => update(option, accent)}
                className="min-h-11 rounded-xl border px-4 text-sm font-medium transition-colors hover:bg-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring aria-pressed:border-primary aria-pressed:bg-primary/15"
              >
                {t(option)}
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="mb-2 text-sm font-medium">{t('accent')}</legend>
          <div className="flex flex-wrap gap-2">
            {colors.map((color) => (
              <button
                key={color.value}
                type="button"
                disabled={!mounted || saving}
                aria-pressed={mounted && accent === color.value}
                onClick={() => update(theme ?? themeMode, color.value)}
                className="flex min-h-11 items-center gap-2 rounded-xl border px-3 text-sm font-medium transition-colors hover:bg-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring aria-pressed:border-primary aria-pressed:bg-primary/15"
              >
                <span
                  aria-hidden="true"
                  className={`size-4 rounded-full ${color.swatch}`}
                />
                {t(color.value)}
              </button>
            ))}
          </div>
        </fieldset>
      </div>
    </section>
  )
}
