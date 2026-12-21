'use client'

import { useEffect } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'

import { GetUnreadNotificationCount } from '@/app/(dashboard)/_actions/notifications'

export const unreadKey = ['notifications', 'unread'] as const

/** Contador de não lidas; atualiza sozinho quando chega um push. */
export function useUnreadNotifications() {
  const queryClient = useQueryClient()

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return
    const onMessage = (event: MessageEvent) => {
      if (event.data?.type === 'notification') {
        queryClient.invalidateQueries({ queryKey: ['notifications'] })
      }
    }
    navigator.serviceWorker.addEventListener('message', onMessage)
    return () =>
      navigator.serviceWorker.removeEventListener('message', onMessage)
  }, [queryClient])

  return useQuery({
    queryKey: unreadKey,
    queryFn: () => GetUnreadNotificationCount(),
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  })
}
