import type { BudgetNotifications } from '@/components/notification-list'

/**
 * Deixa o ícone do app e a bandeja do aparelho iguais ao sino. O Android não
 * aceita um número: ele marca o ícone enquanto houver notificação na bandeja.
 */
export async function syncDevice(notices: NonNullable<BudgetNotifications>) {
  try {
    // zero apaga o número
    await navigator.setAppBadge?.(notices.filter((item) => !item.readAt).length)
    const worker = await navigator.serviceWorker?.getRegistration()
    const read = new Set(
      notices.filter((item) => item.readAt).map(({ id }) => id),
    )
    for (const shown of (await worker?.getNotifications()) ?? [])
      if (read.has(shown.tag)) shown.close()
  } catch {
    // sem permissão de notificação, não há número nem bandeja
  }
}
