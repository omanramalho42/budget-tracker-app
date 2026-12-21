'use client'

import { useEffect } from 'react'

/** Registra o service worker em todas as páginas (PWA e web push). */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {
      // sem service worker o app funciona, só não recebe push
    })
  }, [])
  return null
}
