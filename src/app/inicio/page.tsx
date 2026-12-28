import type { Metadata } from 'next'
import Link from 'next/link'
import { auth } from '@clerk/nextjs/server'
import { getTranslations } from 'next-intl/server'

import { COUNTRIES } from '@/i18n/config'
import { getRegion } from '@/i18n/region'
import { newYearSeason } from '@/lib/new-year'
import { getNotificationUserId } from '@/lib/notifications'
import { refundDays, trialCredits, trialDays } from '@/lib/plan-catalog'
import { publicOffers } from '@/lib/plan-offers'
import { quizOfferEnd } from '@/lib/quiz-offer'
import { cn } from '@/lib/utils'
import {
  MonnyChangelogEasterEgg,
  PlayChangelogButton,
} from '@/components/monny-changelog/monny-changelog-easter-egg'
import { TrustSeals } from '@/components/plans/trust-seals'

import { authDestination } from '../(auth)/auth-destination'
import { AskMonny } from './_components/ask-monny'
import { EbookList } from './_components/ebook-list'
import { Hero } from './_components/hero'
import { LandingNav } from './_components/landing-nav'
import { MoneyButton } from './_components/money-button'
import { MoneyFlow } from './_components/money-flow'
import { MoneyQuiz } from './_components/money-quiz'
import { MonnyEats } from './_components/monny-eats'
import { PlanPicker } from './_components/plan-picker'
import { ReceiptMonny } from './_components/receipt-monny'
import { Parallax, Reveal } from './_components/reveal'
import { ScanStory } from './_components/scan-story'
import { WorthIt } from './_components/worth-it'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Landing')
  const title = t('metaTitle')
  const description = t('metaDescription')
  return { title, description, openGraph: { title, description } }
}

const QUESTIONS = ['Card', 'Free', 'Credits', 'Cancel', 'Phone'] as const

const heading =
  'text-balance text-4xl font-black leading-[1.05] tracking-tight sm:text-5xl'

/** A página abre mesmo que não dê para conferir a oferta do diagnóstico. */
async function savedOffer(signedIn: boolean) {
  try {
    return await quizOfferEnd(signedIn ? await getNotificationUserId() : null)
  } catch (error) {
    console.error('Oferta do diagnóstico indisponível', error)
    return null
  }
}

/** Página pública. O endereço `/` a mostra para quem não entrou na conta. */
export default async function LandingPage({
  searchParams,
}: {
  searchParams: { redirect_url?: string | string[] }
}) {
  const [t, news, { userId }, offers, region] = await Promise.all([
    getTranslations('Landing'),
    getTranslations('MonnyChangelog'),
    auth(),
    publicOffers(),
    getRegion(),
  ])
  const signedIn = Boolean(userId)
  const offerEnd = await savedOffer(signedIn)
  // sem preço da Stripe, não há o que comparar
  const monthly = offers.PREMIUM[1]?.amount
  const sender = process.env.TWILIO_WHATSAPP_FROM
  const facts = {
    days: trialDays,
    credits: trialCredits,
    refund: refundDays,
  }

  return (
    <div
      data-landing
      className="dark overflow-x-clip bg-[#1a0b47] font-[family-name:var(--font-geist-sans)] text-white"
    >
      <LandingNav
        signedIn={signedIn}
        destination={authDestination({
          // repetido no endereço, o parâmetro chega como lista
          redirect_url: [searchParams.redirect_url].flat()[0],
        })}
      />
      <Hero signedIn={signedIn} />
      <div id="recursos">
        <ScanStory />
        <MoneyFlow />
      </div>
      <div id="monny">
        <AskMonny />
      </div>

      <section
        id="diagnostico"
        className="scroll-mt-16 bg-[#d3c2ff] px-5 py-16 text-[#1a0b47] sm:px-8 sm:py-24"
      >
        <MoneyQuiz
          currency={COUNTRIES[region.country].currency}
          monthlyPrice={monthly}
          offerEnd={offerEnd}
          signedIn={signedIn}
        />
      </section>

      <section
        id="precos"
        className="scroll-mt-16 bg-[#120733] px-5 py-20 sm:px-8 sm:py-28"
      >
        <div className="mx-auto max-w-6xl">
          <Reveal className="mx-auto max-w-2xl text-center">
            <h2 className={heading}>{t('plansTitle')}</h2>
            <p className="mt-4 text-lg text-violet-100">
              {t('plansText', facts)}
            </p>
          </Reveal>
          <PlanPicker
            offers={offers}
            newYear={newYearSeason()}
            signedIn={signedIn}
          />
          <TrustSeals className="mt-12 text-violet-100" />
          <p className="mt-10 text-center text-violet-200">
            {t('refundLine', facts)}
          </p>
        </div>
      </section>

      <section
        id="duvidas"
        className="scroll-mt-16 bg-[#f3eeff] px-5 py-20 text-[#1a0b47] sm:px-8 sm:py-28"
      >
        <div className="mx-auto grid max-w-6xl gap-10 lg:grid-cols-[1fr_1.6fr]">
          <h2 className={heading}>{t('questionsTitle')}</h2>
          <div className="divide-y-2 divide-[#1a0b47]/15">
            {QUESTIONS.map((question) => (
              <details key={question} className="group py-2">
                <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 rounded-lg text-lg font-bold focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#5a2be2] [&::-webkit-details-marker]:hidden">
                  {t(`ask${question}`)}
                  <span
                    aria-hidden
                    className="text-3xl font-normal leading-none text-[#5a2be2] transition-transform group-open:rotate-45"
                  >
                    +
                  </span>
                </summary>
                <p className="max-w-prose pb-5 leading-relaxed text-[#1a0b47]/85">
                  {t(`answer${question}`, facts)}
                </p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <EbookList
        signedIn={signedIn}
        whatsapp={sender ? sender.replace(/\D/g, '') : null}
        days={trialDays}
      />

      <section className="overflow-hidden bg-[#ff8a2b] px-5 pt-16 text-[#1a0b47] sm:px-8 lg:pt-20">
        <div className="mx-auto grid max-w-6xl items-center gap-6 lg:grid-cols-[1.2fr_1fr]">
          <div className="lg:pb-20">
            <h2 className="text-balance text-4xl font-black leading-[1.02] tracking-tight sm:text-6xl">
              {t('finalTitle')}
            </h2>
            {signedIn ? (
              <Link
                href="/"
                className="mt-8 inline-flex min-h-14 items-center rounded-2xl bg-[#1a0b47] px-7 text-lg font-bold text-white focus-visible:outline focus-visible:outline-4 focus-visible:outline-white"
              >
                {t('openApp')}
              </Link>
            ) : (
              <MoneyButton
                href="/sign-up"
                skin="bg-[#1a0b47]"
                className="mt-8 min-h-14 px-7 text-lg font-bold text-white focus-visible:outline focus-visible:outline-4 focus-visible:outline-white"
              >
                {t('start')}
              </MoneyButton>
            )}
          </div>
          <Parallax speed={36}>
            <ReceiptMonny className="mx-auto -mb-3 w-[min(74vw,22rem)]" />
          </Parallax>
        </div>
      </section>

      {monthly && (
        <WorthIt monthly={monthly / 100} days={trialDays} signedIn={signedIn} />
      )}

      <MonnyEats />

      <footer className="px-5 py-8 text-sm text-violet-100 sm:px-8">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-2">
          <p>© 2026 Budget Tracker</p>
          <div className="flex flex-wrap items-center gap-x-6">
            <PlayChangelogButton className="inline-flex min-h-11 items-center underline underline-offset-4">
              {news('news')}
            </PlayChangelogButton>
            <Link
              href="/termos-de-servico"
              className="inline-flex min-h-11 items-center underline underline-offset-4"
            >
              {t('terms')}
            </Link>
          </div>
        </div>
      </footer>
      <MonnyChangelogEasterEgg shakeSelector="[data-landing] > *" />
    </div>
  )
}
