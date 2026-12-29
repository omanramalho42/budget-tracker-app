'use client'

import { useLocale, useTranslations } from 'next-intl'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { BellRing, Check } from 'lucide-react'
import { updateBudgetNotification } from '@/app/(dashboard)/_actions/settings'
import type { getBudgetNotifications } from '@/lib/notifications'

export type BudgetNotifications = Awaited<
  ReturnType<typeof getBudgetNotifications>
>

export function NotificationList({
  notifications,
  onOpen,
}: {
  notifications: BudgetNotifications
  /** Fecha a janela dos avisos ao ir para outra tela. */
  onOpen?: () => void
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
      {update.isError && (
        <li role="alert" className="py-3 text-sm">
          {t('couldntUpdateTheAlert')}
        </li>
      )}
      {notifications.map((item) => (
        <li
          key={item.id}
          className={`flex gap-3 py-4 ${item.readAt ? 'opacity-75' : ''}`}
        >
          <div
            aria-hidden="true"
            className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${item.readAt ? 'bg-muted text-muted-foreground' : 'bg-primary/15 text-primary'}`}
          >
            {item.readAt ? (
              <Check className="size-4" />
            ) : (
              <BellRing className="size-4" />
            )}
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-semibold leading-snug">
                {item.title}
              </h2>
              {!item.readAt && (
                <Badge variant="secondary" className="text-[10px]">
                  {t('new')}
                </Badge>
              )}
            </div>
            <p className="break-words text-sm leading-relaxed text-foreground/90">
              {item.message}
            </p>
            <time
              className="block text-xs text-muted-foreground"
              dateTime={item.createdAt}
            >
              {date.format(new Date(item.createdAt))}
            </time>
            <div className="flex flex-wrap gap-1 pt-1">
              {item.url && (
                <Button asChild size="sm">
                  <Link
                    href={item.url}
                    onClick={() => {
                      onOpen?.()
                      if (!item.readAt)
                        update.mutate({ id: item.id, action: 'read' })
                    }}
                  >
                    {t('see')}
                  </Link>
                </Button>
              )}
              {!item.readAt && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={update.isPending}
                  onClick={() => update.mutate({ id: item.id, action: 'read' })}
                >
                  {t('markAsRead')}
                </Button>
              )}
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={update.isPending}
                onClick={() =>
                  update.mutate({ id: item.id, action: 'dismiss' })
                }
              >
                {t('hideAlert')}
              </Button>
            </div>
          </div>
        </li>
      ))}
    </ul>
  )
}
