'use client'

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
    const url = new URL(window.location.href)
    const id = url.searchParams.get('aviso')
    if (!id) return
    updateBudgetNotification(id, 'read')
      .then(() =>
        client.invalidateQueries({ queryKey: ['budget-notifications'] }),
      )
      // continua como não lido no sino
      .catch(() => {})
      .finally(() => {
        // null: com o estado do Next, o roteador poria o endereço antigo de volta
        url.searchParams.delete('aviso')
        if (window.location.pathname === url.pathname)
          window.history.replaceState(null, '', url)
      })
  }, [client])
  return null
}
