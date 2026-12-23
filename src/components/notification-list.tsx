'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useRouter } from 'next/navigation'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { updateBudgetNotification } from '@/app/(dashboard)/_actions/settings'
import type { getBudgetNotifications } from '@/lib/notifications'

export type BudgetNotifications = Awaited<
  ReturnType<typeof getBudgetNotifications>
>

export function NotificationList({
  notifications,
}: {
  notifications: BudgetNotifications
}) {
  const t = useTranslations('NotificationList')
  const date = new Intl.DateTimeFormat(useLocale(), {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: 'America/Sao_Paulo',
  })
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
          ? t('youDontHaveAnyNotificationsYet')
          : t('theNotificationInboxIsWaitingFor')}
      </p>
    )
  }
  return (
    <ul className="divide-y">
      {update.isError && <li role="alert" className="py-3 text-sm">{t('couldntUpdateTheAlert')}</li>}
      {notifications.map((item) => (
        <li key={item.id} className="space-y-1 py-4">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-semibold">{item.title}</h2>
            {!item.readAt && <Badge variant="secondary">{t('new')}</Badge>}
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
                {t('markAsRead')}
              </Button>
            )}
            <Button type="button" variant="ghost" size="sm" disabled={update.isPending} onClick={() => update.mutate({ id: item.id, action: 'dismiss' })}>
              {t('hideAlert')}
            </Button>
          </div>
        </li>
      ))}
    </ul>
  )
}
