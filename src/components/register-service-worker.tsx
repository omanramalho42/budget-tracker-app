'use client'

import { dropParam } from '@/lib/drop-param'
import { useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { syncSubscription } from '@/lib/push-client'
import { updateBudgetNotification } from '@/app/(dashboard)/_actions/settings'

export function RegisterServiceWorker({ publicKey }: { publicKey?: string }) {
  const client = useQueryClient()
  useEffect(() => {
    if (window.isSecureContext && 'serviceWorker' in navigator) {
      void navigator.serviceWorker
        .register('/sw.js')
        .then(() => navigator.serviceWorker.ready)
        // se o servidor perdeu este aparelho, ele volta sem precisar de um toque
        .then((worker) => {
          if (publicKey && 'PushManager' in window)
            return syncSubscription(worker, publicKey)
        })
        .catch(() => {})
    }
  }, [publicKey])
  useEffect(() => {
    // public/sw.js põe na URL o aviso que a pessoa tocou: abrir é ler
    const id = new URL(window.location.href).searchParams.get('aviso')
    if (!id) return
    updateBudgetNotification(id, 'read')
      .then(() =>
        client.invalidateQueries({ queryKey: ['budget-notifications'] }),
      )
      // continua como não lido no sino
      .catch(() => {})
      .finally(() => dropParam(client, 'aviso', id))
  }, [client])
  return null
}
