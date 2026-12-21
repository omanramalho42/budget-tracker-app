'use client'

import { useEffect, useState } from 'react'

import Link from 'next/link'

import { useQuery, useQueryClient } from '@tanstack/react-query'
import { BellRing, X } from 'lucide-react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { GetNotificationSettings } from '@/app/(dashboard)/_actions/notifications'
import { enablePush, pushSupport, syncPush } from '@/lib/push-client'

const DISMISS_KEY = 'push-prompt-dismissed-at'
const DISMISS_MS = 14 * 24 * 60 * 60 * 1000

/**
 * Convida a permitir notificações neste aparelho. O pedido de permissão do
 * navegador só pode sair de um clique, então mostramos o convite com botão.
 */
export function PushPrompt() {
  const queryClient = useQueryClient()
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const settings = useQuery({
    queryKey: ['notifications', 'settings'],
    queryFn: () => GetNotificationSettings(),
    staleTime: 5 * 60_000,
  })

  // mantém a inscrição deste aparelho ligada à conta logada
  useEffect(() => {
    syncPush().catch(() => {})
    if (!('serviceWorker' in navigator)) return
    const onMessage = (event: MessageEvent) => {
      if (event.data?.type === 'pushsubscriptionchange') {
        const key = settings.data?.vapidPublicKey
        if (key) enablePush(key).catch(() => {})
      }
    }
    navigator.serviceWorker.addEventListener('message', onMessage)
    return () =>
      navigator.serviceWorker.removeEventListener('message', onMessage)
  }, [settings.data?.vapidPublicKey])

  useEffect(() => {
    const data = settings.data
    if (!data?.available.web_push || !data.vapidPublicKey) return
    if (!data.preferences.webPush) return
    if (pushSupport() !== 'supported') return
    if (Notification.permission !== 'default') return
    const dismissed = Number(localStorage.getItem(DISMISS_KEY) || 0)
    if (Date.now() - dismissed < DISMISS_MS) return
    setShow(true)
  }, [settings.data])

  if (!show) return null

  async function allow() {
    const key = settings.data?.vapidPublicKey
    if (!key) return
    setBusy(true)
    try {
      const permission = await enablePush(key)
      if (permission === 'granted') {
        toast.success('Notificações ativadas neste aparelho')
      } else {
        localStorage.setItem(DISMISS_KEY, String(Date.now()))
      }
      queryClient.invalidateQueries({ queryKey: ['notifications'] })
      setShow(false)
    } catch {
      toast.error('Não foi possível ativar as notificações')
    } finally {
      setBusy(false)
    }
  }

  function dismiss() {
    localStorage.setItem(DISMISS_KEY, String(Date.now()))
    setShow(false)
  }

  return (
    <div className="border-b border-violet-500/30 bg-violet-500/10">
      <div className="mx-auto flex max-w-screen-2xl items-center gap-3 px-4 py-2 text-sm sm:px-6 lg:px-8">
        <BellRing className="h-4 w-4 shrink-0 text-violet-500" />
        <span className="flex-1">
          Receba os avisos dos seus{' '}
          <Link href="/manage#tetos" className="underline">
            tetos de gasto
          </Link>{' '}
          neste aparelho.
        </span>
        <Button size="sm" disabled={busy} onClick={allow}>
          Permitir notificações
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8"
          onClick={dismiss}
          aria-label="Agora não"
        >
          <X className="h-4 w-4" />
        </Button>
      </div>
    </div>
  )
}
