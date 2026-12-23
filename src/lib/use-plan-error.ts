'use client'

import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { toast } from 'sonner'

import { planErrorReason } from '@/lib/plan-error'

/** Mostra o erro. Se faltou plano ou créditos, diz o motivo e leva aos planos. */
export function usePlanErrorToast() {
  const t = useTranslations('PlanErrors')
  const router = useRouter()
  return (
    error: unknown,
    fallback: string,
    options: { id?: string | number } = {},
  ) => {
    const reason = planErrorReason(error)
    if (!reason) return toast.error(fallback, options)
    toast.error(t(reason), {
      ...options,
      action: { label: t('seePlans'), onClick: () => router.push('/planos') },
    })
  }
}
