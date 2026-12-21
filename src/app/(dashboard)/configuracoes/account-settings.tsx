'use client'

import { useClerk } from '@clerk/nextjs'
import { useEffect, useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { saveDisplayName } from '../_actions/settings'

async function subscriptionRequest(
  method: 'POST' | 'DELETE' | 'PUT',
  body: object,
) {
  const response = await fetch('/api/push/subscriptions', {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10_000),
  })
  if (!response.ok || response.redirected) {
    const result = await response.json().catch(() => null)
    throw new Error(
      result?.error ||
        'Não foi possível atualizar as notificações deste dispositivo.',
    )
  }
  return response
}

function keyBytes(value: string) {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/')
  return Uint8Array.from(
    atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '=')),
    (char) => char.charCodeAt(0),
  )
}

export default function AccountSettings({
  profile,
  publicKey,
}: {
  profile: { firstName: string | null; lastName: string | null; email: string }
  publicKey?: string
}) {
  const { signOut } = useClerk()
  const [firstName, setFirstName] = useState(profile.firstName ?? '')
  const [lastName, setLastName] = useState(profile.lastName ?? '')
  const [saving, setSaving] = useState(false)
  const [registration, setRegistration] = useState<ServiceWorkerRegistration>()
  const [subscription, setSubscription] = useState<PushSubscription | null>(
    null,
  )
  const [staleSubscription, setStaleSubscription] =
    useState<PushSubscription | null>(null)
  const [pushStatus, setPushStatus] = useState('')
  const [pushBusy, setPushBusy] = useState(false)

  useEffect(() => {
    if (!publicKey) {
      setPushStatus('O envio push ainda não foi configurado neste ambiente.')
      return
    }
    if (
      !window.isSecureContext ||
      !('serviceWorker' in navigator) ||
      !('PushManager' in window) ||
      !('Notification' in window)
    ) {
      setPushStatus(
        'Push requer um navegador compatível e uma conexão HTTPS. No iPhone ou iPad, abra o app pela Tela de Início.',
      )
      return
    }
    let active = true
    setPushStatus('Preparando as notificações neste dispositivo…')
    navigator.serviceWorker
      .register('/sw.js')
      .then(() => navigator.serviceWorker.ready)
      .then(async (worker) => {
        const current = await worker.pushManager.getSubscription()
        const browserKey = current?.options.applicationServerKey
        const key = keyBytes(publicKey)
        const oldKey = Boolean(
          browserKey &&
          (browserKey.byteLength !== key.length ||
            !new Uint8Array(browserKey).every(
              (byte, index) => byte === key[index],
            )),
        )
        const registered =
          current && !oldKey
            ? await subscriptionRequest('PUT', { endpoint: current.endpoint })
                .then((response) => response.json())
                .then((data) => data.active === true)
                .catch(() => false)
            : false
        if (!active) return
        setRegistration(worker)
        setSubscription(registered ? current : null)
        setStaleSubscription(oldKey ? current : null)
        setPushStatus(
          Notification.permission === 'denied'
            ? 'As notificações estão bloqueadas nas permissões deste navegador.'
            : registered
              ? 'Push ativado neste dispositivo.'
              : current
                ? 'Clique em Ativar para registrar novamente este dispositivo.'
                : Notification.permission === 'default'
                  ? 'Ao ativar, o navegador vai pedir permissão para enviar notificações.'
                  : 'Push desativado neste dispositivo.',
        )
      })
      .catch(() => {
        if (active)
          setPushStatus(
            'Não foi possível preparar o push. Recarregue a página e tente novamente.',
          )
      })
    return () => {
      active = false
    }
  }, [publicKey])

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    try {
      await saveDisplayName({ firstName, lastName })
      toast.success('Perfil salvo.')
    } catch {
      toast.error('Não foi possível salvar o perfil.')
    } finally {
      setSaving(false)
    }
  }

  async function togglePush() {
    if (!registration || !publicKey) return
    setPushBusy(true)
    try {
      if (subscription) {
        await subscriptionRequest('DELETE', { endpoint: subscription.endpoint })
        setSubscription(null)
        setPushStatus('Push desativado neste dispositivo.')
        await subscription.unsubscribe()
      } else {
        if (staleSubscription) {
          await staleSubscription.unsubscribe()
          setStaleSubscription(null)
          await subscriptionRequest('DELETE', {
            endpoint: staleSubscription.endpoint,
          }).catch(() => undefined)
        }
        // A chamada direta a partir do clique permite ao navegador solicitar permissão.
        const device = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: keyBytes(publicKey),
        })
        try {
          await subscriptionRequest('POST', device.toJSON())
        } catch (error) {
          await device.unsubscribe().catch(() => false)
          throw error
        }
        setSubscription(device)
        setPushStatus('Push ativado neste dispositivo.')
      }
    } catch (error) {
      setPushStatus(
        Notification.permission === 'denied'
          ? 'As notificações estão bloqueadas nas permissões deste navegador.'
          : error instanceof Error
            ? error.message
            : 'Falha ao atualizar o push.',
      )
    } finally {
      setPushBusy(false)
    }
  }

  async function leaveAccount() {
    setPushBusy(true)
    try {
      const worker =
        'serviceWorker' in navigator
          ? await navigator.serviceWorker.getRegistration()
          : undefined
      const device = await worker?.pushManager?.getSubscription()
      if (device) {
        try {
          await subscriptionRequest('DELETE', { endpoint: device.endpoint })
        } finally {
          await device.unsubscribe()
        }
      }
    } catch {
      toast.error(
        'Não foi possível confirmar a desativação do push neste dispositivo.',
      )
    } finally {
      try {
        await signOut({ redirectUrl: '/sign-in' })
      } finally {
        setPushBusy(false)
      }
    }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>Perfil</CardTitle>
          <CardDescription>
            O nome aparece na saudação do painel.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form className="space-y-4" onSubmit={saveProfile}>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="space-y-1 text-sm">
                <span>Nome</span>
                <Input
                  autoComplete="given-name"
                  required
                  maxLength={60}
                  value={firstName}
                  onChange={(event) => setFirstName(event.target.value)}
                />
              </label>
              <label className="space-y-1 text-sm">
                <span>Sobrenome</span>
                <Input
                  autoComplete="family-name"
                  maxLength={100}
                  value={lastName}
                  onChange={(event) => setLastName(event.target.value)}
                />
              </label>
            </div>
            <label className="block space-y-1 text-sm">
              <span>E-mail de acesso</span>
              <Input type="email" value={profile.email} readOnly />
            </label>
            <Button type="submit" disabled={saving}>
              {saving ? 'Salvando…' : 'Salvar perfil'}
            </Button>
          </form>
        </CardContent>
      </Card>
      <div className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle>Notificações push</CardTitle>
            <CardDescription>
              Receba avisos de orçamento neste navegador, inclusive com o app
              fechado quando o sistema permitir.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm" role="status">
              {pushStatus}
            </p>
            <Button
              type="button"
              variant="outline"
              disabled={!registration || pushBusy}
              onClick={togglePush}
            >
              {subscription
                ? 'Desativar neste dispositivo'
                : 'Ativar neste dispositivo'}
            </Button>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Sessão</CardTitle>
          </CardHeader>
          <CardContent>
            <Button
              type="button"
              variant="outline"
              onClick={leaveAccount}
              disabled={pushBusy}
            >
              Sair da conta
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
