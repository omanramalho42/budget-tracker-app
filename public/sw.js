/* global self, clients */
self.addEventListener('push', (event) => {
  let payload
  try {
    payload = event.data?.json()
  } catch {
    payload = null
  }
  event.waitUntil(
    self.registration.showNotification('Budget Tracker', {
      // o servidor manda o texto no idioma da pessoa
      body:
        typeof payload?.body === 'string'
          ? payload.body
          : 'Você tem uma nova notificação.',
      icon: '/logo-192.png',
      // só páginas do próprio app
      data: /^\/(?!\/)/.test(payload?.url) ? payload.url : '/notificacoes',
      tag: typeof payload?.id === 'string' ? payload.id : 'budget-tracker',
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  event.waitUntil(
    (async () => {
      const destination = new URL(
        event.notification.data ?? '/notificacoes',
        self.location.origin,
      )
      const windows = await clients.matchAll({
        type: 'window',
        includeUncontrolled: true,
      })
      const existing = windows.find((client) => client.url === destination.href)
      if (existing) return existing.focus()
      return clients.openWindow(destination.href)
    })(),
  )
})
