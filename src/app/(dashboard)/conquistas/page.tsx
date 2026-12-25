import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'

import { PageContainer, PageHeader } from '@/components/page-layout'

import { AchievementsView } from './_components/achievements-view'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Achievements')
  return { title: t('title') }
}

export default async function AchievementsPage() {
  const t = await getTranslations('Achievements')
  return (
    <PageContainer>
      <PageHeader title={t('title')} description={t('text')} />
      <AchievementsView />
    </PageContainer>
  )
}
