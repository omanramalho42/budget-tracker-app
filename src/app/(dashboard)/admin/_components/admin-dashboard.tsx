'use client'

import { useTranslations } from 'next-intl'
import { useState, type ReactNode } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { MotionConfig, motion } from 'framer-motion'

import { PageContainer, PageHeader } from '@/components/page-layout'
import SkeletonWrapper from '@/components/skeleton-wrapper'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import type { AdminOverview } from '@/lib/admin-metrics'
import { adminPeriods } from '@/schema/admin'

import { AiUsageCard } from './ai-usage-card'
import { getJson, useFormats } from './format'
import { InstagramCard } from './instagram-card'
import { LeadsCard } from './leads-card'
import { ReelsCard } from './reels-card'
import { RemindersCard } from './reminders-card'
import { SearchQualityCard } from './search-quality-card'
import { SubscriptionsCard } from './subscriptions-card'
import { UsersCard } from './users-card'

export default function AdminDashboard({ alerts }: { alerts: ReactNode }) {
  const t = useTranslations('AdminDashboard')
  const { formatUsd, integer } = useFormats()
  const [period, setPeriod] = useState<number>(30)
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
    },
    {
      label: t('activeUsers'),
      value: integer.format(data?.users.active ?? 0),
      detail: t('createdATransactionOrUsedAi'),
    },
    {
      label: t('transactionsCreated'),
      value: integer.format(data?.transactions ?? 0),
      detail: t('eachInstallmentCountsAsOne'),
    },
    {
      label: t('aiCostEstimated'),
      value: formatUsd(data?.ai.costUsd ?? 0),
      detail: t('aiCalls', { uses: integer.format(data?.ai.uses ?? 0) }),
    },
  ]

  return (
    <MotionConfig reducedMotion="user">
      <PageContainer>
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
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {tiles.map((tile, index) => (
            <motion.div
              key={tile.label}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, delay: index * 0.05 }}
            >
              <SkeletonWrapper isLoading={isLoading}>
                <Card className="h-full">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground">
                      {tile.label}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-3xl font-semibold">
                      {data ? tile.value : '—'}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {tile.detail}
                    </p>
                  </CardContent>
                </Card>
              </SkeletonWrapper>
            </motion.div>
          ))}
        </div>
        {data && <SubscriptionsCard subscriptions={data.subscriptions} />}
        <LeadsCard />
        <ReelsCard period={period} />
        <InstagramCard period={period} />
        <UsersCard period={period} />
        <RemindersCard period={period} />
        {data && (
          <>
            <AiUsageCard ai={data.ai} />
            <SearchQualityCard data={data} />
          </>
        )}
        {alerts}
      </PageContainer>
    </MotionConfig>
  )
}
