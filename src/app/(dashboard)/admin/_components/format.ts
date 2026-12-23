import { useMemo } from 'react'
import { useLocale } from 'next-intl'

/** Números e datas do painel no formato do idioma escolhido. */
export function useFormats() {
  const locale = useLocale()
  return useMemo(() => {
    const usd = new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: 'USD',
    })
    const smallUsd = new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 4,
    })
    const brl = new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: 'BRL',
    })
    const date = new Intl.DateTimeFormat(locale, { dateStyle: 'short' })
    const dateTime = new Intl.DateTimeFormat(locale, {
      dateStyle: 'short',
      timeStyle: 'short',
    })
    const dayMonth = new Intl.DateTimeFormat(locale, {
      day: '2-digit',
      month: '2-digit',
      timeZone: 'UTC',
    })
    return {
      integer: new Intl.NumberFormat(locale),
      compact: new Intl.NumberFormat(locale, {
        notation: 'compact',
        maximumFractionDigits: 1,
      }),
      /** Uma leitura custa frações de centavo: duas casas mostrariam zero. */
      formatUsd: (value: number) =>
        (value > 0 && value < 1 ? smallUsd : usd).format(value),
      formatBrl: (cents: number) => brl.format(cents / 100),
      formatDate: (iso: string | null) =>
        iso ? date.format(new Date(iso)) : '—',
      formatDateTime: (iso: string) => dateTime.format(new Date(iso)),
      /** "2026-12-01" → "01/12" */
      dayLabel: (day: string) => dayMonth.format(new Date(day)),
    }
  }, [locale])
}

export const percent = (part: number, total: number) =>
  total ? `${Math.round((part / total) * 100)}%` : '—'

export async function getJson<T>(url: string): Promise<T> {
  const response = await fetch(url)
  // as telas mostram a própria mensagem de erro
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  return response.json()
}
