'use client'

import { useEffect } from 'react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'

import { Monny } from '@/components/monny'
import { Button } from '@/components/ui/button'

import { usePlanDialog } from './plan-dialog'

/** Página de uma ferramenta paga para quem está sem plano: já abre os planos. */
export function LockedTool({ name }: { name: string }) {
  const t = useTranslations('PlanDialog')
  const { openPlans } = usePlanDialog()
  useEffect(() => openPlans(), [openPlans])
  return (
    <div className="mx-auto flex max-w-lg flex-col items-center gap-4 px-4 py-12 text-center">
      <Monny className="w-64" />
      <h1 className="text-2xl font-bold">{t('lockedTitle', { name })}</h1>
      <p className="text-muted-foreground">{t('lockedDescription')}</p>
      <Button
        onClick={() => openPlans()}
        className="h-12 rounded-2xl bg-violet-600 px-6 text-base text-white hover:bg-violet-700"
      >
        {t('seePlans')}
      </Button>
      <Link
        href="/planos"
        className="text-sm text-muted-foreground underline underline-offset-4"
      >
        {t('myPlan')}
      </Link>
    </div>
  )
}
