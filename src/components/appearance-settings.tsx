'use client'

import { useEffect, useState } from 'react'
import { useTheme } from 'next-themes'

const colors = [
  { value: 'purple', label: 'Roxo', swatch: 'bg-violet-500' },
  { value: 'red', label: 'Vermelho', swatch: 'bg-red-500' },
  { value: 'green', label: 'Verde', swatch: 'bg-green-500' },
  { value: 'blue', label: 'Azul', swatch: 'bg-blue-500' },
  { value: 'orange', label: 'Laranja', swatch: 'bg-orange-500' },
] as const

type Accent = (typeof colors)[number]['value']

export function AppearanceSettings() {
  const { theme, setTheme } = useTheme()
  const [mounted, setMounted] = useState(false)
  const [accent, setAccent] = useState<Accent>('purple')

  useEffect(() => {
    const saved = localStorage.getItem('budget-accent')
    if (colors.some((color) => color.value === saved)) {
      setAccent(saved as Accent)
      document.documentElement.dataset.accent = saved as Accent
    }
    setMounted(true)
  }, [])

  function selectAccent(value: Accent) {
    setAccent(value)
    document.documentElement.dataset.accent = value
    localStorage.setItem('budget-accent', value)
  }

  return (
    <section aria-labelledby="appearance-title" className="rounded-2xl border bg-card p-4 sm:p-6">
      <h2 id="appearance-title" className="text-lg font-semibold">Aparência</h2>
      <div className="mt-5 space-y-5">
        <fieldset>
          <legend className="mb-2 text-sm font-medium">Tema</legend>
          <div className="flex flex-wrap gap-2">
            {[
              { value: 'light', label: 'Claro' },
              { value: 'dark', label: 'Escuro' },
              { value: 'system', label: 'Sistema' },
            ].map((option) => (
              <button
                key={option.value}
                type="button"
                disabled={!mounted}
                aria-pressed={mounted && theme === option.value}
                onClick={() => setTheme(option.value)}
                className="min-h-11 rounded-xl border px-4 text-sm font-medium transition-colors hover:bg-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring aria-pressed:border-primary aria-pressed:bg-primary/15"
              >
                {option.label}
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="mb-2 text-sm font-medium">Cor de destaque</legend>
          <div className="flex flex-wrap gap-2">
            {colors.map((color) => (
              <button
                key={color.value}
                type="button"
                disabled={!mounted}
                aria-pressed={mounted && accent === color.value}
                onClick={() => selectAccent(color.value)}
                className="flex min-h-11 items-center gap-2 rounded-xl border px-3 text-sm font-medium transition-colors hover:bg-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring aria-pressed:border-primary aria-pressed:bg-primary/15"
              >
                <span aria-hidden="true" className={`size-4 rounded-full ${color.swatch}`} />
                {color.label}
              </button>
            ))}
          </div>
        </fieldset>
      </div>
    </section>
  )
}
