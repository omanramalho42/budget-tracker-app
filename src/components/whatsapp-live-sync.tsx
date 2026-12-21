'use client'

import { useEffect, useRef } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'

type Activity = {
  linked: boolean
  last: {
    createdAt: string
    amount: number
    type: string
    description: string
  } | null
}

const INTERVAL_MS = 8_000

/**
 * Mantém o painel em dia com o que chega pelo WhatsApp: quando um documento é
 * confirmado na conversa, recarrega os dados da tela sem o usuário atualizar.
 */
export function WhatsAppLiveSync() {
  const queryClient = useQueryClient()
  const router = useRouter()
  const lastSeen = useRef<string | null | undefined>(undefined)

  useEffect(() => {
    let stopped = false
    let timer: ReturnType<typeof setTimeout> | undefined

    async function check() {
      if (document.visibilityState !== 'visible') return schedule()
      try {
        const response = await fetch('/api/whatsapp/activity', {
          cache: 'no-store',
        })
        if (!response.ok) return schedule()
        const activity: Activity = await response.json()
        // sem número vinculado não há o que acompanhar
        if (!activity.linked) return
        const current = activity.last?.createdAt ?? null
        if (lastSeen.current !== undefined && current !== lastSeen.current) {
          await queryClient.invalidateQueries()
          router.refresh()
          if (activity.last) {
            const amount = new Intl.NumberFormat('pt-BR', {
              style: 'currency',
              currency: 'BRL',
            }).format(activity.last.amount)
            toast.success(
              `${activity.last.type === 'income' ? 'Entrada' : 'Gasto'} de ${amount} chegou pelo WhatsApp`,
              { description: activity.last.description },
            )
          }
        }
        lastSeen.current = current
      } catch {
        // rede instável: tenta de novo no próximo ciclo
      }
      schedule()
    }

    function schedule() {
      if (!stopped) timer = setTimeout(check, INTERVAL_MS)
    }

    function onVisible() {
      if (document.visibilityState === 'visible') {
        clearTimeout(timer)
        check()
      }
    }

    check()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      stopped = true
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [queryClient, router])

  return null
}
