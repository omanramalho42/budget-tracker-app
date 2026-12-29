import type { Metadata } from 'next'

import localFont from 'next/font/local'

import { enUS, esES, ptBR } from '@clerk/localizations'
import { ClerkProvider } from '@clerk/nextjs'
import { NextIntlClientProvider } from 'next-intl'
import { getLocale, getTranslations } from 'next-intl/server'

import { ThemeProvider } from '@/components/providers/theme-provider'
import { AccentHydrator } from '@/components/accent-hydrator'
import { KeyboardViewport } from '@/components/keyboard-viewport'
import { GuidedTour } from '@/components/guided-tour'
import { DEFAULT_LANGUAGE, parseLocale } from '@/i18n/config'
import { syncCurrentUser } from "@/lib/sync-user"

import './globals.css'
import QueryClientProvider from '@/components/providers/query-client-provider'

import { Toaster } from 'sonner'
import { TooltipProvider } from '@/components/ui/tooltip'

const geistSans = localFont({
  src: './fonts/GeistVF.woff',
  variable: '--font-geist-sans',
  weight: '100 900',
})
const geistMono = localFont({
  src: './fonts/GeistMonoVF.woff',
  variable: '--font-geist-mono',
  weight: '100 900',
})

// textos do login, do cadastro e do menu da conta
const CLERK_TEXTS = { pt: ptBR, en: enUS, es: esES }

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Metadata')
  return {
    title: t('title'),
    description: t('description'),
    icons: {
      icon: '/logo.png',
      apple: '/apple-icon.png',
    },
  }
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
// Sincroniza e busca os dados do banco
  const userDb = await syncCurrentUser()
  const settings = userDb?.settings
  const locale = await getLocale()
  const language = parseLocale(locale)?.language ?? DEFAULT_LANGUAGE

  return (
    <html className="dark" lang={locale} suppressHydrationWarning>
      <head />
      <ClerkProvider localization={CLERK_TEXTS[language]}>
        <body
          className={`font-sans antialiased ${geistSans.variable} ${geistMono.variable}`}
        >
          <NextIntlClientProvider>
            <Toaster theme='dark' richColors position="bottom-right" />
            <QueryClientProvider>
              <ThemeProvider
                attribute="class"
                defaultTheme="dark"
                enableSystem
                disableTransitionOnChange
              >
                <TooltipProvider>
                  <AccentHydrator themeMode={settings?.themeMode ?? 'dark'} accentColor={settings?.accentColor ?? 'purple'} />
                  <KeyboardViewport />
                  <GuidedTour />
                  <main>{children}</main>
                </TooltipProvider>
              </ThemeProvider>
            </QueryClientProvider>
          </NextIntlClientProvider>
        </body>
      </ClerkProvider>
    </html>
  )
}
