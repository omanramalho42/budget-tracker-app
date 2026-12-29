import { getLocale, getTranslations } from 'next-intl/server'
import {
  Bell,
  CircleHelp,
  CreditCard,
  Palette,
  ShieldAlert,
  Smartphone,
  UserRound,
  Wallet,
} from 'lucide-react'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { PageContainer, PageHeader } from '@/components/page-layout'
import { getNotificationUserId } from '@/lib/notifications'
import { prisma } from '@/lib/prisma'
import AccountSettings from './account-settings'
import { AppearanceSettings } from '@/components/appearance-settings'
import { RiskArea } from './risk-area'
import { SubscriptionSettings } from './subscription-settings'
import { plans, refundDeadline } from '@/lib/plan-catalog'
import { usedRefund } from '@/lib/stripe-billing'
import { publicUrl } from '@/lib/app-url'
import { quickPath } from '@/lib/quick-link'
import { BackTap } from './back-tap'
import { ChannelSettings } from './channel-settings'

export default async function SettingsPage() {
  const t = await getTranslations('SettingsPage')
  const id = await getNotificationUserId()
  if (!id) redirect('/sign-in')
  const [profile, appearance, billing, locale] = await Promise.all([
    prisma.user.findUniqueOrThrow({
      where: { id },
      select: { firstName: true, lastName: true, clerkUserId: true },
    }),
    prisma.userSettings.findUnique({
      where: { userId: id },
      select: { themeMode: true, accentColor: true },
    }),
    prisma.billingAccount.findUnique({ where: { userId: id } }),
    getLocale(),
  ])
  const date = new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium',
    timeZone: 'America/Fortaleza',
  })
  // Um reembolso que parou no meio pode ser concluído mesmo depois do prazo.
  const refunding =
    billing?.stripeSubscriptionId &&
    (await prisma.planSubscription.findFirst({
      where: { id: billing.stripeSubscriptionId, refundedAt: { not: null } },
      select: { id: true },
    }))
  const refundLimit = refunding
    ? billing.paidThrough
    : billing?.paidStartedAt &&
      !(await usedRefund(id, billing.stripeSubscriptionId)) &&
      refundDeadline(billing.paidStartedAt)
  const subscription = billing?.subscriptionStatus === 'active' &&
    billing.plan &&
    billing.paidThrough &&
    billing.paidThrough > new Date() && {
      plan: plans[billing.plan].label,
      accessUntil: date.format(billing.paidThrough),
      refundUntil:
        refundLimit && refundLimit > new Date()
          ? date.format(refundLimit)
          : null,
      canceled: billing.cancelAtPeriodEnd,
    }
  const shortcuts = [
    { href: '#aparencia', label: t('appearance'), Icon: Palette },
    { href: '#conta', label: t('account'), Icon: UserRound },
    { href: '#notificacoes', label: t('notifications'), Icon: Bell },
    { href: '#toque-nas-costas', label: t('backTap'), Icon: Smartphone },
    ...(subscription
      ? [{ href: '#assinatura', label: t('subscription'), Icon: CreditCard }]
      : []),
    { href: '/planos', label: t('plansAndCredits'), Icon: Wallet },
    { href: '/primeiros-passos', label: t('firstSteps'), Icon: CircleHelp },
    { href: '#risco', label: t('riskArea'), Icon: ShieldAlert },
  ]
  return (
    <PageContainer data-tour="page">
      <PageHeader
        title={t('settings')}
        description={t('manageYourProfileAndAlerts')}
      />
      <div className="grid items-start gap-6 lg:grid-cols-[13rem_minmax(0,1fr)]">
        <nav
          aria-label={t('settingsShortcuts')}
          className="flex flex-wrap gap-1 rounded-2xl border bg-card p-2 lg:sticky lg:top-24 lg:flex-col"
        >
          {shortcuts.map(({ href, label, Icon }) => (
            <Link
              key={href}
              className="flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-medium hover:bg-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"
              href={href}
            >
              <Icon
                aria-hidden="true"
                className="size-4 shrink-0 text-muted-foreground"
              />
              {label}
            </Link>
          ))}
        </nav>
        <div className="grid min-w-0 gap-8">
          <div
            id="aparencia"
            data-tour="settings-appearance"
            className="scroll-mt-24"
          >
            <AppearanceSettings
              themeMode={appearance?.themeMode ?? 'dark'}
              accentColor={appearance?.accentColor ?? 'purple'}
            />
          </div>
          <AccountSettings
            profile={{
              firstName: profile.firstName,
              lastName: profile.lastName,
            }}
            channels={
              <ChannelSettings userId={id} clerkUserId={profile.clerkUserId} />
            }
          />
          <div id="toque-nas-costas" className="min-w-0 scroll-mt-24">
            <BackTap
              links={{
                expanse: publicUrl(quickPath('expanse')),
                income: publicUrl(quickPath('income')),
              }}
            />
          </div>
          {subscription && <SubscriptionSettings {...subscription} />}
          <RiskArea />
        </div>
      </div>
    </PageContainer>
  )
}
