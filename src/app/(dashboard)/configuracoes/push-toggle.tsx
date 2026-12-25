'use client'

import { useTranslations } from 'next-intl'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  keyBytes,
  subscriptionRequest,
  syncSubscription,
} from '@/lib/push-client'

/** Liga e desliga o push neste aparelho, no próprio toque. */
export function PushToggle({ publicKey }: { publicKey?: string }) {
  const t = useTranslations('AccountSettings')
  const failure = t('couldntUpdateNotificationsOnThisDevice')
  const [registration, setRegistration] = useState<ServiceWorkerRegistration>()
  const [subscription, setSubscription] = useState<PushSubscription | null>(
    null,
  )
  const [stale, setStale] = useState<PushSubscription | null>(null)
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!publicKey) {
      setStatus(t('pushNotificationsArentSetUpIn'))
      return
    }
    if (
      !window.isSecureContext ||
      !('serviceWorker' in navigator) ||
      !('PushManager' in window) ||
      !('Notification' in window)
    ) {
      setStatus(t('pushNeedsACompatibleBrowserAnd'))
      return
    }
    let active = true
    setStatus(t('gettingNotificationsReadyOnThisDevice'))
    navigator.serviceWorker
      .register('/sw.js')
      .then(() => navigator.serviceWorker.ready)
      .then(async (worker) => {
        const found = await syncSubscription(worker, publicKey)
        if (!active) return
        setRegistration(worker)
        setSubscription(found.active)
        setStale(found.stale)
        setStatus(
          Notification.permission === 'denied'
            ? t('notificationsAreBlockedInThisBrowsers')
            : found.active
              ? t('pushIsOnForThisDevice')
              : Notification.permission === 'default'
                ? t('whenYouTurnItOnThe')
                : t('pushIsOffForThisDevice'),
        )
      })
      .catch(() => {
        if (active) setStatus(t('couldntGetPushReadyReloadThe'))
      })
    return () => {
      active = false
    }
  }, [publicKey, t])

  async function turnOff(device: PushSubscription) {
    await subscriptionRequest('DELETE', { endpoint: device.endpoint }, failure)
    setSubscription(null)
    setStatus(t('pushIsOffForThisDevice'))
    await device.unsubscribe()
  }

  async function turnOn(worker: ServiceWorkerRegistration, key: string) {
    if (stale) {
      await stale.unsubscribe()
      setStale(null)
      await subscriptionRequest(
        'DELETE',
        { endpoint: stale.endpoint },
        failure,
      ).catch(() => undefined)
    }
    // A chamada direta a partir do clique permite ao navegador solicitar permissão.
    const device = await worker.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: keyBytes(key),
    })
    try {
      await subscriptionRequest('POST', device.toJSON(), failure)
    } catch (error) {
      await device.unsubscribe().catch(() => false)
      throw error
    }
    setSubscription(device)
    setStatus(t('pushIsOnForThisDevice'))
  }

  async function toggle() {
    if (!registration || !publicKey) return
    setBusy(true)
    try {
      if (subscription) await turnOff(subscription)
      else await turnOn(registration, publicKey)
    } catch (error) {
      setStatus(
        Notification.permission === 'denied'
          ? t('notificationsAreBlockedInThisBrowsers')
          : // fechar o pedido de permissão não é uma falha
            Notification.permission === 'default'
            ? t('whenYouTurnItOnThe')
            : // o texto do navegador vem em inglês e não ajuda
              error instanceof DOMException
              ? t('couldntUpdatePush')
              : error instanceof Error
                ? error.message
                : t('couldntUpdatePush'),
      )
    } finally {
      setBusy(false)
    }
  }

  async function sendTest() {
    if (!subscription) return
    setBusy(true)
    try {
      await subscriptionRequest(
        'POST',
        { endpoint: subscription.endpoint },
        t('couldntSendTest'),
        '/api/push/test',
      )
      toast.success(t('testSent'))
    } catch (error) {
      toast.error(
        error instanceof Error && !(error instanceof DOMException)
          ? error.message
          : t('couldntSendTest'),
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-2">
      <label className="flex items-start gap-3 text-sm">
        <input
          type="checkbox"
          className="mt-1"
          checked={Boolean(subscription)}
          disabled={!registration || busy}
          onChange={toggle}
        />
        <span>
          <strong>{t('pushNotifications')}</strong>
          <span className="block text-muted-foreground" role="status">
            {status}
          </span>
        </span>
      </label>
      {subscription && (
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="ml-6"
          disabled={busy}
          onClick={sendTest}
        >
          {t('sendTest')}
        </Button>
      )}
    </div>
  )
}
