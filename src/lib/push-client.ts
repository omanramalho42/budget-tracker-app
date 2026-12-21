'use client'

import {
  RemovePushSubscription,
  SavePushSubscription,
} from '@/app/(dashboard)/_actions/notifications'

export type PushSupport =
  | 'supported'
  // iPhone/iPad fora da Tela de Início: o Safari só libera push no PWA
  | 'ios-needs-install'
  | 'unsupported'

export function isStandalone() {
  if (typeof window === 'undefined') return false
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  )
}

export function isIos() {
  if (typeof navigator === 'undefined') return false
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    // iPadOS se apresenta como Mac
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  )
}

export function pushSupport(): PushSupport {
  if (typeof window === 'undefined') return 'unsupported'
  const hasApis =
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  if (isIos() && !isStandalone()) return 'ios-needs-install'
  return hasApis ? 'supported' : 'unsupported'
}

function urlBase64ToUint8Array(base64: string) {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4)
  const raw = atob((base64 + padding).replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(raw, (c) => c.charCodeAt(0))
}

export async function getRegistration() {
  const existing = await navigator.serviceWorker.getRegistration('/')
  return existing ?? navigator.serviceWorker.register('/sw.js', { scope: '/' })
}

export async function currentSubscription() {
  if (pushSupport() !== 'supported') return null
  const registration = await getRegistration()
  return registration.pushManager.getSubscription()
}

async function save(subscription: PushSubscription) {
  const json = subscription.toJSON()
  await SavePushSubscription({
    endpoint: subscription.endpoint,
    keys: { p256dh: json.keys?.p256dh ?? '', auth: json.keys?.auth ?? '' },
    userAgent: navigator.userAgent.slice(0, 512),
  })
}

/**
 * Pede a permissão (precisa vir de um clique do usuário) e inscreve este
 * aparelho. Devolve a permissão final do navegador.
 */
export async function enablePush(vapidPublicKey: string) {
  const permission = await Notification.requestPermission()
  if (permission !== 'granted') return permission

  const registration = await getRegistration()
  await navigator.serviceWorker.ready
  let subscription = await registration.pushManager.getSubscription()
  if (!subscription) {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
    })
  }
  await save(subscription)
  return permission
}

/** Garante que a inscrição deste aparelho está salva na conta logada. */
export async function syncPush() {
  if (pushSupport() !== 'supported') return
  if (Notification.permission !== 'granted') return
  const subscription = await currentSubscription()
  if (subscription) await save(subscription)
}

export async function disablePush() {
  const subscription = await currentSubscription()
  if (!subscription) return
  await RemovePushSubscription(subscription.endpoint)
  await subscription.unsubscribe()
}
