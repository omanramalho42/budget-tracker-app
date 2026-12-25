'use client'

import { useTranslations } from 'next-intl'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Bell } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import {
  NotificationList,
  type BudgetNotifications,
} from '@/components/notification-list'
import { readBudgetNotifications } from '@/app/(dashboard)/_actions/settings'
import { syncDevice } from '@/lib/app-badge'

export function NotificationDialog() {
  const t = useTranslations('NotificationDialog')
  const [open, setOpen] = useState(false)
  const notifications = useQuery({
    queryKey: ['budget-notifications'],
    staleTime: 30_000,
    refetchInterval: 60_000,
    retry: false,
    networkMode: 'always',
    queryFn: async ({ signal }): Promise<BudgetNotifications> => {
      const response = await fetch('/api/notifications', {
        cache: 'no-store',
        signal: AbortSignal.any([signal, AbortSignal.timeout(15_000)]),
      })
      if (!response.ok || response.redirected)
        throw new Error(t('couldntCheckTheAlerts'))
      return response.json()
    },
  })
  const markRead = useMutation({
    mutationFn: () => readBudgetNotifications(),
    onSuccess: () => notifications.refetch(),
  })

  const unread = notifications.data?.filter((item) => !item.readAt).length ?? 0
  useEffect(() => {
    if (notifications.data) void syncDevice(notifications.data)
  }, [notifications.data])
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="icon" className="relative" aria-label={unread ? t('unreadNotifications', { unread }) : t('notifications')}>
          <Bell className="h-5 w-5" />
          {unread > 0 && <span aria-hidden className="absolute right-0.5 top-0.5 rounded-full bg-primary px-1 text-[10px] text-primary-foreground">{unread}</span>}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-[calc(100%-2rem)] sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t('notifications')}</DialogTitle>
          <DialogDescription>
            {t('recentAlertsFromYourBudgets')}
          </DialogDescription>
        </DialogHeader>
        <div
          className="max-h-[50dvh] overflow-y-auto pr-2"
          aria-busy={notifications.isFetching}
        >
          {notifications.isLoading && (
            <p role="status" className="text-sm text-muted-foreground">
              {t('loadingAlerts')}
            </p>
          )}
          {notifications.isError && (
            <div className="space-y-2">
              <p role="alert" className="text-sm">
                {t('couldntCheckTheAlerts')}
              </p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => notifications.refetch()}
              >
                {t('tryAgain')}
              </Button>
            </div>
          )}
          {notifications.data !== undefined && (
            <NotificationList notifications={notifications.data} />
          )}
        </div>
        {markRead.isError && (
          <p role="alert" className="text-sm">
            {t('couldntMarkTheAlertsAsRead')}
          </p>
        )}
        <DialogFooter className="gap-2">
          <Button asChild variant="ghost">
            <Link href="/configuracoes#notificacoes" onClick={() => setOpen(false)}>
              {t('setUpPush')}
            </Link>
          </Button>
          {notifications.data?.some((item) => !item.readAt) && (
            <Button
              variant="outline"
              disabled={markRead.isPending}
              onClick={() => markRead.mutate()}
            >
              {markRead.isPending ? t('updating') : t('markAllAsRead')}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
