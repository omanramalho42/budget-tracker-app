'use client'

import { useRouter } from 'next/navigation'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { updateBudgetNotification } from '@/app/(dashboard)/_actions/settings'
import type { getBudgetNotifications } from '@/lib/notifications'

export type BudgetNotifications = Awaited<
  ReturnType<typeof getBudgetNotifications>
>

const date = new Intl.DateTimeFormat('pt-BR', {
  dateStyle: 'short',
  timeStyle: 'short',
  timeZone: 'America/Sao_Paulo',
})

export function NotificationList({
  notifications,
}: {
  notifications: BudgetNotifications
}) {
  const query = useQueryClient()
  const router = useRouter()
  const update = useMutation({
    mutationFn: (input: { id: string; action: 'read' | 'dismiss' }) =>
      updateBudgetNotification(input.id, input.action),
    onSuccess: async () => {
      router.refresh()
      await query.invalidateQueries({ queryKey: ['budget-notifications'] })
    },
  })
  if (!notifications?.length) {
    return (
      <p className="py-4 text-sm text-muted-foreground">
        {notifications
          ? 'Você ainda não tem notificações.'
          : 'A caixa de notificações aguarda a atualização do banco deste ambiente.'}
      </p>
    )
  }
  return (
    <ul className="divide-y">
      {update.isError && <li role="alert" className="py-3 text-sm">Não foi possível atualizar o aviso.</li>}
      {notifications.map((item) => (
        <li key={item.id} className="space-y-1 py-4">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-semibold">{item.title}</h2>
            {!item.readAt && <Badge variant="secondary">Nova</Badge>}
          </div>
          <p className="text-sm">{item.message}</p>
          <time
            className="text-xs text-muted-foreground"
            dateTime={item.createdAt}
          >
            {date.format(new Date(item.createdAt))}
          </time>
          <div className="flex flex-wrap gap-1">
            {!item.readAt && (
              <Button type="button" variant="ghost" size="sm" disabled={update.isPending} onClick={() => update.mutate({ id: item.id, action: 'read' })}>
                Marcar como lida
              </Button>
            )}
            <Button type="button" variant="ghost" size="sm" disabled={update.isPending} onClick={() => update.mutate({ id: item.id, action: 'dismiss' })}>
              Ocultar aviso
            </Button>
          </div>
        </li>
      ))}
    </ul>
  )
}
