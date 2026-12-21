'use client'

import React, { useState } from 'react'

import Link from 'next/link'
import { useRouter } from 'next/navigation'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { formatDistanceToNow } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import { toast } from 'sonner'
import {
  AlertTriangle,
  Bell,
  BellRing,
  CheckCheck,
  Gauge,
  Trash2,
} from 'lucide-react'

import SkeletonWrapper from '@/components/skeleton-wrapper'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { cn } from '@/lib/utils'

import {
  DeleteNotifications,
  DeleteReadNotifications,
  GetNotifications,
  MarkAllNotificationsRead,
  MarkNotificationsRead,
  NotificationRow,
} from '../_actions/notifications'

import NotificationSettingsCard from './_components/notification-settings-card'

const listKey = ['notifications', 'list'] as const

const kindStyle: Record<string, { icon: React.ReactNode; className: string }> =
  {
    budget_activated: {
      icon: <Gauge className="h-5 w-5" />,
      className: 'bg-violet-500/10 text-violet-500',
    },
    budget_warning: {
      icon: <BellRing className="h-5 w-5" />,
      className: 'bg-amber-500/10 text-amber-500',
    },
    budget_exceeded: {
      icon: <AlertTriangle className="h-5 w-5" />,
      className: 'bg-rose-500/10 text-rose-500',
    },
  }

export default function NotificationsPage() {
  const queryClient = useQueryClient()
  const router = useRouter()
  const [filter, setFilter] = useState<'all' | 'unread'>('all')

  const query = useQuery({
    queryKey: listKey,
    queryFn: () => GetNotifications(),
    refetchInterval: 60_000,
  })

  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: ['notifications'] })

  const markRead = useMutation({
    mutationFn: (ids: string[]) => MarkNotificationsRead(ids),
    onSuccess: refresh,
  })
  const markAll = useMutation({
    mutationFn: () => MarkAllNotificationsRead(),
    onSuccess: refresh,
    onError: () => toast.error('Aconteceu algo de errado'),
  })
  const remove = useMutation({
    mutationFn: (ids: string[]) => DeleteNotifications(ids),
    onSuccess: refresh,
    onError: () => toast.error('Não foi possível apagar'),
  })
  const removeRead = useMutation({
    mutationFn: () => DeleteReadNotifications(),
    onSuccess: () => {
      toast.success('Notificações lidas apagadas')
      refresh()
    },
    onError: () => toast.error('Não foi possível apagar'),
  })

  const all = query.data ?? []
  const unread = all.filter((n) => !n.readAt)
  const shown = filter === 'unread' ? unread : all

  function open(notification: NotificationRow) {
    if (!notification.readAt) markRead.mutate([notification.id])
    if (notification.url) router.push(notification.url)
  }

  return (
    <>
      <div className="border-b bg-card">
        <div className="mx-4 flex flex-col gap-2 py-6 sm:mx-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="flex items-center gap-2 text-2xl font-bold sm:text-3xl">
              <Bell className="h-7 w-7 text-violet-500" />
              Notificações
            </p>
            <p className="text-sm text-muted-foreground sm:text-base">
              Avisos dos seus tetos de gasto e onde você quer recebê-los
            </p>
          </div>
        </div>
      </div>

      <div className="mx-auto flex w-full max-w-screen-lg flex-col gap-4 p-4 sm:px-8">
        <NotificationSettingsCard />

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <Tabs
            value={filter}
            onValueChange={(v) => setFilter(v as 'all' | 'unread')}
          >
            <TabsList>
              <TabsTrigger value="all">Todas ({all.length})</TabsTrigger>
              <TabsTrigger value="unread">
                Não lidas ({unread.length})
              </TabsTrigger>
            </TabsList>
          </Tabs>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              className="gap-1"
              disabled={unread.length === 0 || markAll.isPending}
              onClick={() => markAll.mutate()}
            >
              <CheckCheck className="h-4 w-4" />
              Marcar todas como lidas
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="gap-1 hover:bg-rose-500/20 hover:text-rose-500"
              disabled={all.length === unread.length || removeRead.isPending}
              onClick={() => removeRead.mutate()}
            >
              <Trash2 className="h-4 w-4" />
              Apagar lidas
            </Button>
          </div>
        </div>

        <SkeletonWrapper isLoading={query.isLoading}>
          {shown.length === 0 ? (
            <Card>
              <CardContent className="flex h-40 flex-col items-center justify-center gap-2 text-center">
                <Bell className="h-8 w-8 text-muted-foreground" />
                <p>
                  {filter === 'unread'
                    ? 'Nenhuma notificação não lida'
                    : 'Nenhuma notificação por aqui'}
                </p>
                <p className="text-sm text-muted-foreground">
                  Ative um teto de gasto em{' '}
                  <Link href="/manage#tetos" className="underline">
                    Gerenciar
                  </Link>{' '}
                  para receber avisos.
                </p>
              </CardContent>
            </Card>
          ) : (
            <Card className="divide-y">
              {shown.map((notification) => {
                const style = kindStyle[notification.kind] ?? {
                  icon: <Bell className="h-5 w-5" />,
                  className: 'bg-muted text-muted-foreground',
                }
                return (
                  <div
                    key={notification.id}
                    className={cn(
                      'flex items-start gap-3 p-4',
                      !notification.readAt && 'bg-violet-500/5',
                    )}
                  >
                    <div className={cn('rounded-lg p-2', style.className)}>
                      {style.icon}
                    </div>
                    <button
                      type="button"
                      className="flex min-w-0 flex-1 flex-col gap-1 text-left"
                      onClick={() => open(notification)}
                    >
                      <span className="flex items-center gap-2 font-medium">
                        {notification.title}
                        {!notification.readAt && (
                          <Badge className="h-5 bg-violet-500 px-1.5 text-[10px] hover:bg-violet-500">
                            Nova
                          </Badge>
                        )}
                      </span>
                      <span className="text-sm text-muted-foreground">
                        {notification.body}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {formatDistanceToNow(new Date(notification.createdAt), {
                          addSuffix: true,
                          locale: ptBR,
                        })}
                      </span>
                    </button>
                    <div className="flex shrink-0 gap-1">
                      {!notification.readAt && (
                        <Button
                          variant="ghost"
                          size="icon"
                          title="Marcar como lida"
                          onClick={() => markRead.mutate([notification.id])}
                        >
                          <CheckCheck className="h-4 w-4" />
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        size="icon"
                        title="Apagar"
                        className="hover:bg-rose-500/20 hover:text-rose-500"
                        onClick={() => remove.mutate([notification.id])}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                )
              })}
            </Card>
          )}
        </SkeletonWrapper>
      </div>
    </>
  )
}
