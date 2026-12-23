import 'server-only'
import { cache } from 'react'
import { cookies, headers } from 'next/headers'
import { auth } from '@clerk/nextjs/server'
import { createTranslator } from 'next-intl'

import { prisma } from '@/lib/prisma'
import {
  COUNTRIES,
  DEFAULT_COUNTRY,
  DEFAULT_LANGUAGE,
  detectRegion,
  isCountry,
  isLanguage,
  LOCALE_COOKIE,
  parseLocale,
  toLocale,
  type Region,
} from './config'
import { MESSAGES } from './messages'

/** Sem escolha salva, quem já usava o app continua em português do Brasil. */
export function savedRegion(settings: {
  language: string | null
  country: string | null
}): Region {
  const country = isCountry(settings.country)
    ? settings.country
    : DEFAULT_COUNTRY
  return {
    country,
    language: isLanguage(settings.language)
      ? settings.language
      : isCountry(settings.country)
        ? COUNTRIES[country].language
        : DEFAULT_LANGUAGE,
  }
}

/** Região do visitante sem conta configurada: cookie ou palpite. */
export function visitorRegion(): Region {
  const requestHeaders = headers()
  return (
    parseLocale(cookies().get(LOCALE_COOKIE)?.value) ??
    detectRegion(
      requestHeaders.get('accept-language'),
      requestHeaders.get('x-vercel-ip-country'),
    )
  )
}

/** Dados iniciais de quem ainda não tem configurações salvas. */
export function newUserSettings() {
  const region = visitorRegion()
  return { ...region, currency: COUNTRIES[region.country].currency as string }
}

export const getRegion = cache(async (): Promise<Region> => {
  const visitor = visitorRegion()
  try {
    const { userId } = await auth()
    if (!userId) return visitor
    const settings = await prisma.userSettings.findFirst({
      where: { user: { clerkUserId: userId } },
      select: { language: true, country: true },
    })
    return settings ? savedRegion(settings) : visitor
  } catch (error) {
    // o idioma nunca pode derrubar a página
    console.error('Não foi possível ler o idioma do usuário.', error)
    return visitor
  }
})

/**
 * Tradutor de um usuário fora de uma requisição dele (Inngest, webhooks), onde
 * não há sessão nem cookie.
 */
export async function getUserTranslator(userId: string) {
  const settings = await prisma.userSettings.findUnique({
    where: { userId },
    select: { language: true, country: true },
  })
  return regionTranslator(
    savedRegion(settings ?? { language: null, country: null }),
  )
}

export const regionTranslator = (region: Region) =>
  createTranslator({
    locale: toLocale(region),
    messages: MESSAGES[region.language],
  })

export type Translator = Awaited<ReturnType<typeof getUserTranslator>>
