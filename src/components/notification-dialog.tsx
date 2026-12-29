'use client'

import { useTranslations } from 'next-intl'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Bell, Settings2 } from 'lucide-react'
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
  const [filter, setFilter] = useState<'all' | 'unread'>('all')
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
  const visibleNotifications =
    filter === 'unread'
      ? (notifications.data?.filter((item) => !item.readAt) ??
        notifications.data)
      : notifications.data
  useEffect(() => {
    if (notifications.data) syncDevice(notifications.data).catch(() => {})
  }, [notifications.data])
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative"
          aria-label={
            unread ? t('unreadNotifications', { unread }) : t('notifications')
          }
        >
          <Bell className="h-5 w-5" />
          {unread > 0 && (
            <span
              aria-hidden
              className="absolute right-1 top-1 h-2.5 w-2.5 rounded-full border-2 border-background bg-rose-500"
            />
          )}
        </Button>
      </DialogTrigger>
      <DialogContent className="!bottom-0 !left-0 !right-0 !top-auto flex !max-h-[90dvh] w-full !translate-x-0 !translate-y-0 flex-col gap-0 overflow-hidden rounded-t-2xl border bg-popover p-0 shadow-2xl sm:!bottom-auto sm:!left-auto sm:!right-4 sm:!top-16 sm:!max-h-[min(80dvh,720px)] sm:w-[min(430px,calc(100vw-2rem))] sm:rounded-2xl">
        <DialogHeader className="border-b px-5 pb-0 pt-5 text-left">
          <div className="flex items-center justify-between gap-4 pr-8">
            <DialogTitle className="text-xl">{t('notifications')}</DialogTitle>
            <Button
              asChild
              variant="ghost"
              size="icon"
              aria-label={t('setUpPush')}
            >
              <Link
                href="/configuracoes#notificacoes"
                onClick={() => setOpen(false)}
              >
                <Settings2 className="h-4 w-4" />
              </Link>
            </Button>
          </div>
          <DialogDescription>
            {t('recentAlertsFromYourBudgets')}
          </DialogDescription>
          <div className="flex items-center justify-between gap-3 pt-3">
            <div
              className="flex gap-5"
              role="group"
              aria-label={t('filterNotifications')}
            >
              <button
                type="button"
                aria-pressed={filter === 'all'}
                onClick={() => setFilter('all')}
                className={`min-h-10 border-b-2 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${filter === 'all' ? 'border-primary text-foreground' : 'border-transparent text-muted-foreground'}`}
              >
                {t('all')}
              </button>
              <button
                type="button"
                aria-pressed={filter === 'unread'}
                onClick={() => setFilter('unread')}
                className={`min-h-10 border-b-2 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${filter === 'unread' ? 'border-primary text-foreground' : 'border-transparent text-muted-foreground'}`}
              >
                {t('unread')}{' '}
                <span className="ml-1 rounded-full bg-muted px-1.5 py-0.5 text-xs tabular-nums">
                  {unread}
                </span>
              </button>
            </div>
            {unread > 0 && (
              <button
                type="button"
                className="min-h-10 text-right text-xs font-medium text-muted-foreground hover:text-foreground disabled:opacity-50"
                disabled={markRead.isPending}
                onClick={() => markRead.mutate()}
              >
                {markRead.isPending ? t('updating') : t('markAllAsRead')}
              </button>
            )}
          </div>
        </DialogHeader>
        <div
          className="min-h-0 flex-1 overflow-y-auto px-5"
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
          {visibleNotifications !== undefined &&
            (filter === 'unread' && visibleNotifications?.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                {t('noUnread')}
              </p>
            ) : (
              <NotificationList
                notifications={visibleNotifications}
                onOpen={() => setOpen(false)}
              />
            ))}
        </div>
        {markRead.isError && (
          <p role="alert" className="text-sm">
            {t('couldntMarkTheAlertsAsRead')}
          </p>
        )}
        <DialogFooter className="border-t px-5 py-3">
          <Button asChild variant="ghost" className="w-full justify-center">
            <Link
              href="/configuracoes#notificacoes"
              onClick={() => setOpen(false)}
            >
              {t('setUpPush')}
            </Link>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
