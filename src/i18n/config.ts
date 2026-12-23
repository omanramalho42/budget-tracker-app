// Países, idiomas e moedas oferecidos no /wizard e em Gerenciar.
// Para acrescentar um idioma: inclua-o em LANGUAGES, crie messages/<idioma>.json
// com as mesmas chaves de pt.json e registre-o em src/i18n/messages.ts.
import type { CurrencyCode } from '@/lib/currencies'

export const LANGUAGES = ['pt', 'en', 'es'] as const
export type Language = (typeof LANGUAGES)[number]

export const LANGUAGE_NAMES: Record<Language, string> = {
  pt: 'Português',
  en: 'English',
  es: 'Español',
}

// Lido só quando não há usuário com idioma salvo (ex.: tela de login)
export const LOCALE_COOKIE = 'budget-tracker-locale'

export const DEFAULT_LANGUAGE: Language = 'pt'
export const DEFAULT_COUNTRY: CountryCode = 'BR'

// País → idioma e moeda sugeridos. Quem mora em um país cujo idioma ainda não
// tem tradução recebe o inglês, e pode trocar.
export const COUNTRIES = {
  AO: { language: 'pt', currency: 'AOA' },
  AR: { language: 'es', currency: 'ARS' },
  AT: { language: 'en', currency: 'EUR' },
  AU: { language: 'en', currency: 'AUD' },
  BE: { language: 'en', currency: 'EUR' },
  BO: { language: 'es', currency: 'BOB' },
  BR: { language: 'pt', currency: 'BRL' },
  CA: { language: 'en', currency: 'CAD' },
  CH: { language: 'en', currency: 'CHF' },
  CL: { language: 'es', currency: 'CLP' },
  CO: { language: 'es', currency: 'COP' },
  CR: { language: 'es', currency: 'CRC' },
  CV: { language: 'pt', currency: 'CVE' },
  DE: { language: 'en', currency: 'EUR' },
  DO: { language: 'es', currency: 'DOP' },
  EC: { language: 'es', currency: 'USD' },
  ES: { language: 'es', currency: 'EUR' },
  FR: { language: 'en', currency: 'EUR' },
  GB: { language: 'en', currency: 'GBP' },
  GT: { language: 'es', currency: 'GTQ' },
  IE: { language: 'en', currency: 'EUR' },
  IT: { language: 'en', currency: 'EUR' },
  JP: { language: 'en', currency: 'JPY' },
  LU: { language: 'en', currency: 'EUR' },
  MX: { language: 'es', currency: 'MXN' },
  MZ: { language: 'pt', currency: 'MZN' },
  NL: { language: 'en', currency: 'EUR' },
  NZ: { language: 'en', currency: 'NZD' },
  PA: { language: 'es', currency: 'USD' },
  PE: { language: 'es', currency: 'PEN' },
  PT: { language: 'pt', currency: 'EUR' },
  PY: { language: 'es', currency: 'PYG' },
  SV: { language: 'es', currency: 'USD' },
  US: { language: 'en', currency: 'USD' },
  UY: { language: 'es', currency: 'UYU' },
  ZA: { language: 'en', currency: 'ZAR' },
} as const satisfies Record<
  string,
  { language: Language; currency: CurrencyCode }
>

export type CountryCode = keyof typeof COUNTRIES
export const COUNTRY_CODES = Object.keys(COUNTRIES) as CountryCode[]

/** Países sem tradução própria, em que o inglês é só a sugestão mais próxima. */
export const ENGLISH_FALLBACK: readonly CountryCode[] = [
  'AT',
  'BE',
  'CH',
  'DE',
  'FR',
  'IT',
  'JP',
  'LU',
  'NL',
]

export type Region = { language: Language; country: CountryCode }

export const isLanguage = (value: unknown): value is Language =>
  LANGUAGES.includes(value as Language)

export const isCountry = (value: unknown): value is CountryCode =>
  typeof value === 'string' && Object.hasOwn(COUNTRIES, value)

/** `pt` + `PT` → `pt-PT`: o idioma escolhe os textos, o país as datas. */
export const toLocale = ({ language, country }: Region) =>
  `${language}-${country}`

export function parseLocale(value: string | null | undefined): Region | null {
  const [language, country] = (value ?? '').split('-')
  return isLanguage(language) && isCountry(country)
    ? { language, country }
    : null
}

/**
 * Palpite para quem ainda não escolheu: país da conexão (cabeçalho da Vercel)
 * e idioma do navegador.
 */
export function detectRegion(
  acceptLanguage: string | null,
  ipCountry: string | null,
): Region {
  const preferred = (acceptLanguage ?? '')
    .split(',')
    .map((item) => {
      const [tag, ...params] = item.trim().split(';')
      const quality = params.find((param) => param.trim().startsWith('q='))
      return { tag, q: quality ? Number(quality.trim().slice(2)) || 0 : 1 }
    })
    .filter(({ tag, q }) => tag && tag !== '*' && q > 0)
    .sort((a, b) => b.q - a.q)
    .map(({ tag }) => tag.split('-'))

  const browserCountry = preferred
    .map((parts) => parts.at(-1)?.toUpperCase())
    .find(isCountry)
  const known = isCountry(ipCountry) ? ipCountry : browserCountry
  const first = preferred[0]?.[0]?.toLowerCase()
  const browserLanguage = preferred
    .map(([language]) => language.toLowerCase())
    .find(isLanguage)

  // sem nenhuma pista do país, vale o país mais comum do idioma do navegador
  const country =
    known ??
    (browserLanguage === 'en'
      ? 'US'
      : browserLanguage === 'es'
        ? 'ES'
        : first && !browserLanguage
          ? 'US'
          : DEFAULT_COUNTRY)
  return { country, language: browserLanguage ?? COUNTRIES[country].language }
}
