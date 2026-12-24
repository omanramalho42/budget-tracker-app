import type { Metadata } from 'next'
import Link from 'next/link'
import { auth } from '@clerk/nextjs/server'
import { getTranslations } from 'next-intl/server'

import { PlanPicker } from '@/components/plans/plan-picker'
import { Monny } from '@/components/monny'
import { monnyArt } from '@/lib/monny-art'
import {
  featureCredits,
  refundDays,
  trialCredits,
  trialDays,
} from '@/lib/plan-catalog'
import { publicOffers } from '@/lib/plan-status'
import { cn } from '@/lib/utils'

import { ChatDemo } from './_components/chat-demo'
import { Hero } from './_components/hero'
import { LandingNav } from './_components/landing-nav'
import { MonnyEats } from './_components/monny-eats'
import { Parallax, Reveal } from './_components/reveal'
import { ScanStory } from './_components/scan-story'
import { TiltCard } from './_components/tilt-card'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Landing')
  const title = t('metaTitle')
  const description = t('metaDescription')
  return { title, description, openGraph: { title, description } }
}

/** `wide` ocupa duas colunas. */
const FEATURES = [
  { key: 'statement', art: 'cartao', wide: true, color: 'bg-[#d9ccff]' },
  { key: 'whatsapp', art: 'celular', wide: false, color: 'bg-[#ffd9b3]' },
  { key: 'prices', art: 'carrinho', wide: false, color: 'bg-[#ffd9b3]' },
  { key: 'goals', art: 'alvo', wide: true, color: 'bg-[#d9ccff]' },
  { key: 'charts', art: 'grafico', wide: true, color: 'bg-[#d9ccff]' },
  { key: 'reminders', art: 'sino', wide: false, color: 'bg-[#ffd9b3]' },
] as const

const COSTS = [
  ['costChat', featureCredits.chat],
  ['costSavings', featureCredits.savings],
  ['costScan', featureCredits.scan],
  ['costInvoice', featureCredits.invoicePage],
  ['costWhatsapp', featureCredits.whatsappText],
  ['costWhatsappAudio', featureCredits.whatsappAudio],
  ['costWhatsappReceipt', featureCredits.whatsappReceipt],
] as const
const HIGHEST = Math.max(...COSTS.map(([, cost]) => cost))

const QUESTIONS = ['Card', 'Free', 'Credits', 'Cancel', 'Phone'] as const

const heading =
  'text-balance text-4xl font-black leading-[1.05] tracking-tight sm:text-5xl'

/** Página pública. O endereço `/` a mostra para quem não entrou na conta. */
export default async function LandingPage() {
  const [t, { userId }, offers] = await Promise.all([
    getTranslations('Landing'),
    auth(),
    publicOffers(),
  ])
  const signedIn = Boolean(userId)
  const facts = {
    days: trialDays,
    credits: trialCredits,
    refund: refundDays,
  }

  return (
    <div className="dark overflow-x-clip bg-[#1a0b47] font-[family-name:var(--font-geist-sans)] text-white">
      <LandingNav signedIn={signedIn} />
      <Hero body={monnyArt().body} signedIn={signedIn} />
      <ScanStory />

      <section className="bg-[#f3eeff] px-5 py-20 text-[#1a0b47] sm:px-8 sm:py-28">
        <div className="mx-auto max-w-6xl">
          <Reveal>
            <h2 className={cn(heading, 'max-w-3xl')}>{t('featuresTitle')}</h2>
          </Reveal>
          <ul className="mt-12 grid gap-5 md:grid-cols-3">
            {FEATURES.map(({ key, art, wide, color }, index) => (
              <li key={key} className={cn('min-w-0', wide && 'md:col-span-2')}>
                <Reveal delay={(index % 2) * 0.08} className="h-full">
                  <TiltCard
                    className={cn(
                      'relative flex h-full min-h-72 flex-col justify-end overflow-hidden rounded-[2rem] p-6 sm:p-8',
                      color,
                    )}
                  >
                    <Parallax
                      speed={-26}
                      turn={index % 2 ? 9 : -9}
                      className={cn(
                        'absolute -right-3 -top-3 w-40',
                        wide && 'md:-right-2 md:bottom-0 md:top-6 md:w-60',
                      )}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={`/ilustracoes/${art}.png`}
                        alt=""
                        width={256}
                        height={256}
                        loading="lazy"
                        className="w-full"
                      />
                    </Parallax>
                    <div
                      className={cn(
                        'relative pt-32',
                        wide && 'md:max-w-[58%] md:pt-0',
                      )}
                    >
                      <h3 className="text-2xl font-extrabold leading-tight">
                        {t(`${key}Title`)}
                      </h3>
                      <p className="mt-2 text-base leading-relaxed text-[#1a0b47]/85">
                        {t(`${key}Text`)}
                      </p>
                    </div>
                  </TiltCard>
                </Reveal>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <MonnyEats />

      <section className="overflow-hidden bg-[#3a1899] px-5 py-20 sm:px-8 sm:py-28">
        <div className="mx-auto grid max-w-6xl items-center gap-10 lg:grid-cols-2 lg:gap-16">
          <Parallax
            speed={50}
            className="mx-auto w-full max-w-md lg:max-w-none"
          >
            <Monny mood="speaking" className="mx-auto w-full max-w-lg" />
          </Parallax>
          <div className="min-w-0">
            <Reveal>
              <h2 className={heading}>{t('chatTitle')}</h2>
              <p className="mb-8 mt-4 text-lg leading-relaxed text-violet-50">
                {t('chatText')}
              </p>
            </Reveal>
            <ChatDemo />
            <p className="mt-4 text-sm text-violet-100">{t('chatSample')}</p>
          </div>
        </div>
      </section>

      <section
        id="precos"
        className="scroll-mt-16 bg-[#120733] px-5 py-20 sm:px-8 sm:py-28"
      >
        <div className="mx-auto max-w-5xl">
          <Reveal className="mx-auto max-w-2xl text-center">
            <h2 className={heading}>{t('plansTitle')}</h2>
            <p className="mt-4 text-lg text-violet-100">
              {t('plansText', facts)}
            </p>
          </Reveal>
          <PlanPicker
            offers={offers}
            mode="signup"
            className="mt-10 [--background:258_60%_24%] [--border:258_45%_34%] [--card:258_65%_16%] [--muted-foreground:256_60%_82%] [--muted:258_70%_11%]"
          />
          <p className="mt-5 text-center text-sm text-violet-200">
            {t('refundLine', facts)}
          </p>

          <Reveal className="mt-16 grid gap-8 lg:grid-cols-[1fr_1.4fr] lg:gap-14">
            <div>
              <h3 className="text-2xl font-extrabold sm:text-3xl">
                {t('costsTitle')}
              </h3>
              <p className="mt-3 text-violet-100">{t('costsText')}</p>
            </div>
            <ul className="space-y-3">
              {COSTS.map(([key, cost]) => (
                <li key={key}>
                  <div className="flex justify-between gap-4">
                    <span>{t(key)}</span>
                    <span className="font-bold tabular-nums">{cost}</span>
                  </div>
                  <div
                    aria-hidden
                    className="mt-1.5 h-2 rounded-full bg-[#ff8a2b]"
                    style={{ width: `${(cost / HIGHEST) * 100}%` }}
                  />
                </li>
              ))}
            </ul>
          </Reveal>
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

      <section className="overflow-hidden bg-[#ff8a2b] px-5 pt-16 text-[#1a0b47] sm:px-8 lg:pt-20">
        <div className="mx-auto grid max-w-6xl items-center gap-6 lg:grid-cols-[1.2fr_1fr]">
          <div className="lg:pb-20">
            <h2 className="text-balance text-4xl font-black leading-[1.02] tracking-tight sm:text-6xl">
              {t('finalTitle')}
            </h2>
            <Link
              href={signedIn ? '/' : '/sign-up'}
              className="mt-8 inline-flex min-h-14 items-center rounded-2xl bg-[#1a0b47] px-7 text-lg font-bold text-white transition-transform hover:scale-[1.03] focus-visible:outline focus-visible:outline-4 focus-visible:outline-white active:scale-[.98]"
            >
              {t(signedIn ? 'openApp' : 'start')}
            </Link>
          </div>
          <Parallax speed={36}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={monnyArt().body}
              alt=""
              width={960}
              height={868}
              loading="lazy"
              className="mx-auto -mb-10 w-full max-w-md"
            />
          </Parallax>
        </div>
      </section>

      <footer className="px-5 py-8 text-sm text-violet-100 sm:px-8">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-2">
          <p>© 2026 Budget Tracker</p>
          <Link
            href="/termos-de-servico"
            className="inline-flex min-h-11 items-center underline underline-offset-4"
          >
            {t('terms')}
          </Link>
        </div>
      </footer>
    </div>
  )
}
