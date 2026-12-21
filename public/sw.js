/* Service worker do Budget Tracker: recebe os avisos de web push e permite
 * instalar o app como PWA (celular e computador). */

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))

// Necessário para o navegador oferecer a instalação; não guarda nada em cache.
self.addEventListener('fetch', () => {})

self.addEventListener('push', (event) => {
  let data = {}
  try {
    data = event.data ? event.data.json() : {}
  } catch {
    data = { body: event.data ? event.data.text() : '' }
  }

  const title = data.title || 'Budget Tracker'
  const url = data.url || '/notificacoes'
  const tag = data.tag || (data.id ? `notification-${data.id}` : undefined)

  event.waitUntil(
    (async () => {
      // mesma tag: se o aviso já está na tela deste aparelho, não repete
      if (tag) {
        const shown = await self.registration.getNotifications({ tag })
        if (shown.length > 0) return
      }
      await self.registration.showNotification(title, {
        body: data.body || '',
        icon: '/icons/icon-192.png',
        badge: '/icons/icon-192.png',
        tag,
        data: { url, id: data.id },
      })
      // avisa as abas abertas para atualizarem o contador
      const windows = await self.clients.matchAll({ type: 'window' })
      windows.forEach((client) =>
        client.postMessage({ type: 'notification', id: data.id }),
      )
    })(),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = new URL(
    (event.notification.data && event.notification.data.url) || '/notificacoes',
    self.location.origin,
  ).href

  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({
        type: 'window',
        includeUncontrolled: true,
      })
      for (const client of windows) {
        if (new URL(client.url).origin === self.location.origin) {
          await client.focus()
          if ('navigate' in client) await client.navigate(url)
          return
        }
      }
      await self.clients.openWindow(url)
    })(),
  )
})

// o navegador trocou a inscrição: as abas abertas registram a nova
self.addEventListener('pushsubscriptionchange', (event) => {
  event.waitUntil(
    self.clients
      .matchAll({ type: 'window' })
      .then((windows) =>
        windows.forEach((client) =>
          client.postMessage({ type: 'pushsubscriptionchange' }),
        ),
      ),
  )
})
