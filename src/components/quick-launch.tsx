'use client'

import { useEffect } from 'react'
import { usePathname, useRouter } from 'next/navigation'

import { AWAY_MS, firstScreen, opensQuick, quickPath } from '@/lib/quick-link'

/**
 * No aparelho em que a pessoa pediu, o app instalado abre no lançamento rápido.
 * É o que faz os toques atrás funcionarem no Android, que abre apps, não links.
 */
export function QuickLaunch() {
  const router = useRouter()
  const pathname = usePathname()

  useEffect(() => {
    const go = () => {
      if (opensQuick()) router.push(quickPath('expanse'))
    }
    // aberto por um aviso ou atalho, o app vai para a tela pedida
    if (
      firstScreen() &&
      pathname === '/' &&
      matchMedia('(display-mode: standalone)').matches
    )
      go()
    let left = 0
    const back = () => {
      if (document.hidden) {
        left = Date.now()
        return
      }
      const away = left && Date.now() - left > AWAY_MS
      left = 0
      // com uma janela aberta, a pessoa estava no meio de alguma coisa
      if (
        away &&
        matchMedia('(display-mode: standalone)').matches &&
        !document.querySelector('[role=dialog],[role=alertdialog]')
      )
        go()
    }
    document.addEventListener('visibilitychange', back)
    return () => document.removeEventListener('visibilitychange', back)
  }, [pathname, router])
  return null
}
