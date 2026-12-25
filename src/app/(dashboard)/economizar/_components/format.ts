import { useLocale } from 'next-intl'

// os preços compartilhados são sempre de lojas do Brasil, em reais
export const money = (cents: number) =>
  (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

type Priced = {
  soldBy: 'kg' | 'L' | null
  perMeasure: { cents: number; measure: 'kg' | 'L' } | null
}

/** "R$ 26,90/kg" no que é pesado; "R$ 7,95" no que vem embalado. */
export const priceOf = (cents: number, { soldBy }: Pick<Priced, 'soldBy'>) =>
  soldBy ? `${money(cents)}/${soldBy}` : money(cents)

/** "R$ 5,50/L" de uma embalagem; null se o preço já é por medida. */
export const measurePrice = ({ soldBy, perMeasure }: Priced) =>
  soldBy || !perMeasure
    ? null
    : `${money(perMeasure.cents)}/${perMeasure.measure}`

/** Datas, distâncias e quantidades no formato do idioma escolhido. */
export function useFormats() {
  const locale = useLocale()
  return {
    /** "2026-12-01" → "01/12/2026", sem mudar de dia pelo fuso horário. */
    day: (date: string) =>
      new Date(date).toLocaleDateString(locale, {
        timeZone: 'UTC',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      }),
    distance: (km: number) =>
      km < 1
        ? `${Math.round(km * 1000)} m`
        : `${km.toLocaleString(locale, { maximumFractionDigits: 1 })} km`,
    decimal: (value: number) => value.toLocaleString(locale),
  }
}

export const duration = (minutes: number) => {
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  if (!hours) return `${minutes} min`
  return rest ? `${hours} h ${rest} min` : `${hours} h`
}

export const place = (...parts: (string | null)[]) =>
  parts.filter(Boolean).join(', ')
