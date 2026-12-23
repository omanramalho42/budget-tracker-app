import type { Metadata } from 'next'

import localFont from 'next/font/local'

import { ClerkProvider } from '@clerk/nextjs'

import { ThemeProvider } from '@/components/providers/theme-provider'
import { AccentHydrator } from '@/components/accent-hydrator'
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

export const metadata: Metadata = {
  title: "Budget Tracker - Laboratório de finanças",
  description: "Gerêncie suas finanças e despesas de forma dinâmica",
  icons: {
    icon: "/logo3.png",
    apple: "/pwa-192.png",
  },
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
// Sincroniza e busca os dados do banco
  const userDb = await syncCurrentUser()
  const settings = userDb?.settings

  return (
    <html className="dark" lang="pt-BR" suppressHydrationWarning>
      <head />
      <ClerkProvider>
        <body
          className={`font-sans antialiased ${geistSans.variable} ${geistMono.variable}`}
        >
          <Toaster theme='dark' richColors position="bottom-right" />
          <QueryClientProvider>
            <ThemeProvider
              attribute="class"
              defaultTheme="dark"
              enableSystem
              disableTransitionOnChange
            >
              <AccentHydrator themeMode={settings?.themeMode ?? 'dark'} accentColor={settings?.accentColor ?? 'purple'} />
              <TooltipProvider>
                <main>{children}</main>
              </TooltipProvider>
            </ThemeProvider>
          </QueryClientProvider>
        </body>
      </ClerkProvider>
    </html>
  )
}
