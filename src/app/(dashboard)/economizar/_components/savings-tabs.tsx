'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ArrowRight, PiggyBank, Search } from 'lucide-react'
import { useTranslations } from 'next-intl'

import SkeletonWrapper from '@/components/skeleton-wrapper'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useUserSettings } from '@/hooks/use-money'

import { GetSavingsGoals } from '../../_actions/savings'
import GoalGrid from '../../cofrinho/_components/goal-grid'

import SavingsFinder from './savings-finder'

/** Comparar preços e, na outra aba, as metas do cofrinho com o rendimento. */
export default function SavingsTabs() {
  const t = useTranslations('SavingsFinder')
  const [tab, setTab] = useState('precos')
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('aba') === 'metas')
      setTab('metas')
  }, [])
  useEffect(() => {
    // o guia pedido de novo aponta para partes da comparação
    const showPrices = () => setTab('precos')
    window.addEventListener('budget:replay-tour', showPrices)
    return () => window.removeEventListener('budget:replay-tour', showPrices)
  }, [])

  return (
    <Tabs value={tab} onValueChange={setTab}>
      <div className="mx-auto w-full max-w-screen-2xl px-4 pt-5 sm:px-6 lg:px-8">
        <TabsList className="h-11">
          <TabsTrigger value="precos" className="h-9 gap-2">
            <Search aria-hidden className="size-4" />
            {t('pricesTab')}
          </TabsTrigger>
          <TabsTrigger value="metas" className="h-9 gap-2">
            <PiggyBank aria-hidden className="size-4" />
            {t('goalsTab')}
          </TabsTrigger>
        </TabsList>
      </div>
      {/* continua montada, para a busca não se perder ao trocar de aba */}
      <TabsContent
        value="precos"
        forceMount
        className="mt-0 data-[state=inactive]:hidden"
      >
        <SavingsFinder />
      </TabsContent>
      <TabsContent value="metas" className="mt-0">
        <Goals />
      </TabsContent>
    </Tabs>
  )
}

function Goals() {
  const t = useTranslations('SavingsFinder')
  const settings = useUserSettings()
  const goals = useQuery({
    queryKey: ['savings-goals'],
    queryFn: () => GetSavingsGoals(),
  })
  return (
    <main className="mx-auto flex w-full max-w-screen-2xl flex-col gap-5 px-4 py-7 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-3xl font-bold">{t('goalsTab')}</h1>
          <p className="text-muted-foreground">{t('goalsDescription')}</p>
        </div>
        <Button variant="outline" asChild>
          <Link href="/cofrinho">
            {t('openSavings')}
            <ArrowRight aria-hidden className="ml-2 size-4" />
          </Link>
        </Button>
      </div>
      <SkeletonWrapper isLoading={goals.isLoading || settings.isLoading}>
        <GoalGrid
          goals={(goals.data ?? []).filter((goal) => !goal.archived)}
          currency={settings.data?.currency || 'BRL'}
        />
      </SkeletonWrapper>
    </main>
  )
}
