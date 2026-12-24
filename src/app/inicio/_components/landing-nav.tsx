import Link from 'next/link'
import { getTranslations } from 'next-intl/server'

import { Logo } from '@/components/logo'

const link =
  'inline-flex min-h-11 items-center rounded-xl px-3 font-semibold hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white'

export async function LandingNav({ signedIn }: { signedIn: boolean }) {
  const t = await getTranslations('Landing')
  return (
    <header className="fixed inset-x-0 top-0 z-40 bg-[#1a0b47]/95">
      <nav
        aria-label={t('navigation')}
        className="mx-auto flex min-h-16 max-w-7xl items-center justify-between gap-2 px-4 sm:px-8"
      >
        {/* no celular, só o símbolo: sobra espaço para os botões */}
        <div className="[&_span]:hidden sm:[&_span]:inline">
          <Logo />
        </div>
        <div className="flex items-center gap-1 text-sm">
          <a href="#recursos" className={`${link} hidden md:inline-flex`}>
            {t('navFeatures')}
          </a>
          <a href="#precos" className={`${link} hidden sm:inline-flex`}>
            {t('navPrices')}
          </a>
          <a href="#duvidas" className={`${link} hidden md:inline-flex`}>
            {t('navQuestions')}
          </a>
          {!signedIn && (
            <Link href="/sign-in" className={link}>
              {t('signIn')}
            </Link>
          )}
          <Link
            href={signedIn ? '/' : '/sign-up'}
            className="inline-flex min-h-11 items-center whitespace-nowrap rounded-xl bg-white px-4 font-bold text-[#1a0b47] hover:bg-violet-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            {t(signedIn ? 'openApp' : 'signUp')}
          </Link>
        </div>
      </nav>
    </header>
  )
}
