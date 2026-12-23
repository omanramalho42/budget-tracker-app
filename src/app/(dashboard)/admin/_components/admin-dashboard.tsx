'use client'

import { useState } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { MotionConfig, motion } from 'framer-motion'

import { PageContainer, PageHeader } from '@/components/page-layout'
import SkeletonWrapper from '@/components/skeleton-wrapper'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import type { AdminOverview } from '@/lib/admin-metrics'
import { adminPeriods } from '@/schema/admin'

import { AiUsageCard } from './ai-usage-card'
import { formatUsd, getJson, integer } from './format'
import { SearchQualityCard } from './search-quality-card'
import { UsersCard } from './users-card'

export default function AdminDashboard() {
  const [period, setPeriod] = useState<number>(30)
  const { data, isLoading, isError } = useQuery({
    queryKey: ['admin', 'overview', period],
    queryFn: () =>
      getJson<AdminOverview>(`/api/admin/overview?period=${period}`),
    placeholderData: keepPreviousData,
  })

  const tiles = [
    {
      label: 'Usuários',
      value: integer.format(data?.users.total ?? 0),
      detail: `${integer.format(data?.users.new ?? 0)} novos no período`,
    },
    {
      label: 'Usuários ativos',
      value: integer.format(data?.users.active ?? 0),
      detail: 'Criaram transação ou usaram IA',
    },
    {
      label: 'Transações criadas',
      value: integer.format(data?.transactions ?? 0),
      detail: 'Cada parcela conta como uma',
    },
    {
      label: 'Custo de IA (estimado)',
      value: formatUsd(data?.ai.costUsd ?? 0),
      detail: `${integer.format(data?.ai.uses ?? 0)} chamadas à IA`,
    },
  ]

  return (
    <MotionConfig reducedMotion="user">
      <PageContainer>
        <PageHeader
          title="Painel de admin"
          description="Usuários, consumo de IA e qualidade das consultas."
          actions={
            <Tabs
              value={String(period)}
              onValueChange={(value) => setPeriod(Number(value))}
            >
              <TabsList aria-label="Período">
                {adminPeriods.map((days) => (
                  <TabsTrigger key={days} value={String(days)}>
                    {days} dias
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
          }
        />
        {isError && (
          <p role="alert" className="text-sm text-destructive">
            Não foi possível carregar os números. Recarregue a página.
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
        <UsersCard period={period} />
        {data && (
          <>
            <AiUsageCard ai={data.ai} />
            <SearchQualityCard data={data} />
          </>
        )}
      </PageContainer>
    </MotionConfig>
  )
}
