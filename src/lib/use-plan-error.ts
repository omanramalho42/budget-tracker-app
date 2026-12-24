'use client'

import { toast } from 'sonner'

import { usePlansDialog } from '@/components/plans/plans-dialog'
import { planErrorReason } from '@/lib/plan-error'

/** Mostra o erro. Se faltou plano ou créditos, abre o aviso certo. */
export function usePlanErrorToast() {
  const showPlans = usePlansDialog()
  return (
    error: unknown,
    fallback: string,
    options: { id?: string | number } = {},
  ) => {
    const reason = planErrorReason(error)
    if (!reason) return toast.error(fallback, options)
    if (options.id !== undefined) toast.dismiss(options.id)
    showPlans(reason)
  }
}
