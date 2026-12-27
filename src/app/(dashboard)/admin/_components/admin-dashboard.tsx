'use client'

import { useTranslations } from 'next-intl'
import { useState, type ReactNode } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { MotionConfig, motion } from 'framer-motion'

import { PageContainer, PageHeader } from '@/components/page-layout'
import { Activity, Bell, Bot, CreditCard, Search, Users } from 'lucide-react'
import SkeletonWrapper from '@/components/skeleton-wrapper'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import type { AdminOverview } from '@/lib/admin-metrics'
import { adminPeriods } from '@/schema/admin'

import { AiUsageCard } from './ai-usage-card'
import { getJson, useFormats } from './format'
import { InstagramCard } from './instagram-card'
import { LeadsCard } from './leads-card'
import { RemindersCard } from './reminders-card'
import { SearchQualityCard } from './search-quality-card'
import { SubscriptionsCard } from './subscriptions-card'
import { UsersCard } from './users-card'

export default function AdminDashboard({ alerts }: { alerts: ReactNode }) {
  const t = useTranslations('AdminDashboard')
  const { formatUsd, integer } = useFormats()
  const [period, setPeriod] = useState<number>(30)
  const [activeSection, setActiveSection] = useState('overview')
  const { data, isLoading, isError } = useQuery({
    queryKey: ['admin', 'overview', period],
    queryFn: () =>
      getJson<AdminOverview>(`/api/admin/overview?period=${period}`),
    placeholderData: keepPreviousData,
  })

  const tiles = [
    {
      label: t('users'),
      value: integer.format(data?.users.total ?? 0),
      detail: t('newInPeriod', { new: integer.format(data?.users.new ?? 0) }),
      icon: Users,
      tone: 'text-sky-500 dark:text-sky-300',
    },
    {
      label: t('activeUsers'),
      value: integer.format(data?.users.active ?? 0),
      detail: t('createdATransactionOrUsedAi'),
      icon: Activity,
      tone: 'text-emerald-600 dark:text-emerald-300',
    },
    {
      label: t('transactionsCreated'),
      value: integer.format(data?.transactions ?? 0),
      detail: t('eachInstallmentCountsAsOne'),
      icon: CreditCard,
      tone: 'text-orange-600 dark:text-orange-300',
    },
    {
      label: t('aiCostEstimated'),
      value: formatUsd(data?.ai.costUsd ?? 0),
      detail: t('aiCalls', { uses: integer.format(data?.ai.uses ?? 0) }),
      icon: Bot,
      tone: 'text-violet-600 dark:text-violet-300',
    },
  ]

  const sections = [
    { id: 'overview', label: t('overview'), icon: Activity },
    { id: 'subscriptions', label: t('subscriptions'), icon: CreditCard },
    { id: 'leads', label: t('leads'), icon: Users },
    { id: 'instagram', label: t('instagram'), icon: Bell },
    { id: 'users', label: t('users'), icon: Users },
    { id: 'reminders', label: t('reminders'), icon: Bell },
    { id: 'ai', label: t('aiUsage'), icon: Bot },
    { id: 'quality', label: t('lookupQuality'), icon: Search },
  ]

  return (
    <MotionConfig reducedMotion="user">
      <PageContainer className="max-w-[1720px]">
        <PageHeader
          title={t('adminPanel')}
          description={t('usersAiUsageAndLookupQuality')}
          actions={
            <Tabs
              value={String(period)}
              onValueChange={(value) => setPeriod(Number(value))}
            >
              <TabsList aria-label={t('period')}>
                {adminPeriods.map((days) => (
                  <TabsTrigger key={days} value={String(days)}>
                    {t('lastDays', { days })}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
          }
        />
        {isError && (
          <p role="alert" className="text-sm text-destructive">
            {t('couldntLoadTheNumbersReloadThe')}
          </p>
        )}
        <div className="grid items-start gap-6 lg:grid-cols-[220px_minmax(0,1fr)]">
          <aside
            className="hidden rounded-2xl border bg-card p-3 lg:sticky lg:top-24 lg:block"
            aria-label={t('sections')}
          >
            <p className="px-3 pb-2 pt-1 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              {t('sections')}
            </p>
            <nav className="space-y-1" aria-label={t('sections')}>
              {sections.map(({ id, label, icon: Icon }) => (
                <a
                  key={id}
                  href={`#admin-${id}`}
                  onClick={() => setActiveSection(id)}
                  aria-current={activeSection === id ? 'location' : undefined}
                  className={`flex min-h-10 items-center gap-3 rounded-xl px-3 py-2 text-sm transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${activeSection === id ? 'bg-muted font-semibold text-foreground' : 'text-muted-foreground'}`}
                >
                  <Icon aria-hidden="true" className="size-4 shrink-0" />
                  {label}
                </a>
              ))}
            </nav>
          </aside>
          <div className="min-w-0 space-y-5">
            <section
              id="admin-overview"
              className="scroll-mt-24 space-y-4"
              aria-label={t('overview')}
            >
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {tiles.map((tile, index) => (
                  <motion.div
                    key={tile.label}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.25, delay: index * 0.05 }}
                  >
                    <SkeletonWrapper isLoading={isLoading}>
                      <Card
                        className={`h-full overflow-hidden border-border/80 bg-card shadow-sm dark:bg-[#16191d] ${index === 1 ? 'dark:bg-[radial-gradient(ellipse_at_top_right,rgba(16,185,129,0.16),transparent_70%)]' : ''}`}
                      >
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                          <CardTitle className="text-sm font-medium text-muted-foreground">
                            {tile.label}
                          </CardTitle>
                          <tile.icon
                            aria-hidden="true"
                            className={`size-4 ${tile.tone}`}
                          />
                        </CardHeader>
                        <CardContent>
                          <p className="text-3xl font-semibold tabular-nums tracking-tight">
                            {data ? tile.value : '—'}
                          </p>
                          <p className="mt-2 text-xs text-muted-foreground">
                            {tile.detail}
                          </p>
                          {index === 1 && data && (
                            <div
                              role="progressbar"
                              aria-label={t('activeUsers')}
                              aria-valuemin={0}
                              aria-valuemax={Math.max(1, data.users.total)}
                              aria-valuenow={data.users.active}
                              className="mt-4 h-1.5 overflow-hidden rounded-full bg-muted"
                            >
                              <span
                                className="block h-full rounded-full bg-emerald-500"
                                style={{
                                  width: `${data.users.total ? Math.min(100, (data.users.active / data.users.total) * 100) : 0}%`,
                                }}
                              />
                            </div>
                          )}
                        </CardContent>
                      </Card>
                    </SkeletonWrapper>
                  </motion.div>
                ))}
              </div>
            </section>
            <div id="admin-subscriptions" className="scroll-mt-24">
              {data && <SubscriptionsCard subscriptions={data.subscriptions} />}
            </div>
            <div id="admin-leads" className="scroll-mt-24">
              <LeadsCard />
            </div>
            <div id="admin-instagram" className="scroll-mt-24">
              <InstagramCard period={period} />
            </div>
            <div id="admin-users" className="scroll-mt-24">
              <UsersCard period={period} />
            </div>
            <div id="admin-reminders" className="scroll-mt-24">
              <RemindersCard period={period} />
            </div>
            {data && (
              <>
                <div id="admin-ai" className="scroll-mt-24">
                  <AiUsageCard ai={data.ai} />
                </div>
                <div id="admin-quality" className="scroll-mt-24">
                  <SearchQualityCard data={data} />
                </div>
              </>
            )}
            {alerts}
          </div>
        </div>
      </PageContainer>
    </MotionConfig>
  )
}
