// `locale` define como o valor é escrito (separadores e posição do símbolo)
export const Currencies = [
  { value: 'BRL', symbol: 'R$', locale: 'pt-BR' },
  { value: 'USD', symbol: '$', locale: 'en-US' },
  { value: 'EUR', symbol: '€', locale: 'de-DE' },
  { value: 'GBP', symbol: '£', locale: 'en-GB' },
  { value: 'JPY', symbol: '¥', locale: 'ja-JP' },
  { value: 'AOA', symbol: 'Kz', locale: 'pt-AO' },
  { value: 'ARS', symbol: '$', locale: 'es-AR' },
  { value: 'AUD', symbol: '$', locale: 'en-AU' },
  { value: 'BOB', symbol: 'Bs', locale: 'es-BO' },
  { value: 'CAD', symbol: '$', locale: 'en-CA' },
  { value: 'CHF', symbol: 'CHF', locale: 'de-CH' },
  { value: 'CLP', symbol: '$', locale: 'es-CL' },
  { value: 'COP', symbol: '$', locale: 'es-CO' },
  { value: 'CRC', symbol: '₡', locale: 'es-CR' },
  { value: 'CVE', symbol: '$', locale: 'pt-CV' },
  { value: 'DOP', symbol: 'RD$', locale: 'es-DO' },
  { value: 'GTQ', symbol: 'Q', locale: 'es-GT' },
  { value: 'MXN', symbol: '$', locale: 'es-MX' },
  { value: 'MZN', symbol: 'MTn', locale: 'pt-MZ' },
  { value: 'NZD', symbol: '$', locale: 'en-NZ' },
  { value: 'PEN', symbol: 'S/', locale: 'es-PE' },
  { value: 'PYG', symbol: 'Gs.', locale: 'es-PY' },
  { value: 'UYU', symbol: '$', locale: 'es-UY' },
  { value: 'ZAR', symbol: 'R', locale: 'en-ZA' },
] as const

export const DEFAULT_CURRENCY = 'BRL'

export type Currency = (typeof Currencies)[number]
export type CurrencyCode = Currency['value']

/** "R$ · Real brasileiro", com o nome no idioma do app. */
export function currencyLabel(currency: Currency, locale: string) {
  const name =
    new Intl.DisplayNames(locale, { type: 'currency' }).of(currency.value) ??
    currency.value
  return `${currency.symbol} · ${name.charAt(0).toUpperCase()}${name.slice(1)}`
}
