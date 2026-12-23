// Datas e valores no idioma da conversa
import { GetFormatterForCurrency } from '../helpers'
import type { Texts } from './texts'

/** `iso` em AAAA-MM-DD. Em português, DD/MM/AAAA. */
export function formatDate(t: Texts, iso: string) {
  if (t.locale === 'pt-BR') return iso.split('-').reverse().join('/')
  // com o nome do mês: "05/12" muda de sentido de um país para outro
  return new Intl.DateTimeFormat(t.locale, {
    dateStyle: 'medium',
    timeZone: 'UTC',
  }).format(new Date(`${iso}T00:00:00Z`))
}

export function formatShortDate(t: Texts, iso: string) {
  if (t.locale === 'pt-BR') return formatDate(t, iso).slice(0, 5)
  return new Intl.DateTimeFormat(t.locale, {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(new Date(`${iso}T00:00:00Z`))
}

export function formatMoney(t: Texts, value: number, currency = 'BRL') {
  if (t.locale === 'pt-BR')
    return GetFormatterForCurrency(currency).format(value)
  return new Intl.NumberFormat(t.locale, {
    style: 'currency',
    currency,
  }).format(value)
}
