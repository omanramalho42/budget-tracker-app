'use client'

import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'

import { creditsKey } from '@/app/(dashboard)/assistente/credits-pill'
import { usePlanDialog } from '@/components/plans/plan-dialog'
import { planErrorReason } from '@/lib/plan-error'

/**
 * Mostra o erro de uma ferramenta. Sem plano, abre os planos; sem créditos,
 * abre o aviso de créditos, que é outro.
 */
export function usePlanErrorToast() {
  const client = useQueryClient()
  const { openPlans, openCredits } = usePlanDialog()
  return (
    error: unknown,
    fallback: string,
    options: { id?: string | number } = {},
  ) => {
    const reason = planErrorReason(error)
    if (!reason) return toast.error(fallback, options)
    if (options.id !== undefined) toast.dismiss(options.id)
    void client.invalidateQueries({ queryKey: creditsKey })
    if (reason === 'expired') openPlans()
    else openCredits()
  }
}
