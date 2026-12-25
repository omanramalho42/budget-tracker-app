/* global self, clients */
const text = (value, fallback) =>
  typeof value === 'string' && value ? value : fallback
// só páginas e arquivos do próprio app
const ownPath = (value, fallback) =>
  /^\/(?![\\/])/.test(value) ? value : fallback

self.addEventListener('push', (event) => {
  let payload
  try {
    payload = event.data?.json()
  } catch {
    payload = null
  }
  const tasks = [
    // o servidor manda o texto no idioma da pessoa
    self.registration.showNotification(text(payload?.title, 'Budget Tracker'), {
      body: text(payload?.body, 'Você tem uma nova notificação.'),
      icon: ownPath(payload?.icon, '/logo-192.png'),
      image: ownPath(payload?.image),
      // barra de status do Android: vale só a transparência
      badge: '/monny/push/simbolo.png',
      data: {
        url: ownPath(payload?.url, '/notificacoes'),
        id: text(payload?.id),
      },
      tag: text(payload?.tag ?? payload?.id, 'budget-tracker'),
    }),
  ]
  // número no ícone do app: iPhone e computador
  if (Number.isInteger(payload?.unread) && 'setAppBadge' in self.navigator)
    tasks.push(self.navigator.setAppBadge(payload.unread).catch(() => {}))
  event.waitUntil(Promise.all(tasks))
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  event.waitUntil(
    (async () => {
      const { url, id } = event.notification.data ?? {}
      const destination = new URL(url ?? '/notificacoes', self.location.origin)
      // a página marca o aviso como lido (register-service-worker.tsx)
      if (id) destination.searchParams.set('aviso', id)
      const windows = await clients.matchAll({
        type: 'window',
        includeUncontrolled: true,
      })
      const existing = windows.find(
        (client) => new URL(client.url).pathname === destination.pathname,
      )
      if (existing) {
        try {
          await existing.focus()
          return await existing.navigate(destination.href)
        } catch {
          // janela que este service worker ainda não controla
        }
      }
      return clients.openWindow(destination.href)
    })(),
  )
})
