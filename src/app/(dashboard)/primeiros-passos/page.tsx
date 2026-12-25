import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'

import { PageContainer, PageHeader } from '@/components/page-layout'

import { TrailView } from './_components/trail-view'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Trail')
  return { title: t('title') }
}

export default async function FirstStepsPage() {
  const t = await getTranslations('Trail')
  return (
    <PageContainer>
      <PageHeader title={t('title')} description={t('text')} />
      <TrailView />
    </PageContainer>
  )
}
