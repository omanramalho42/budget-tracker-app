'use client'

import React, { useEffect, useState } from 'react'

import Link from 'next/link'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  BellRing,
  Mail,
  MessageCircle,
  MessageSquareText,
  Share,
  Smartphone,
} from 'lucide-react'

import SkeletonWrapper from '@/components/skeleton-wrapper'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { Switch } from '@/components/ui/switch'
import {
  PushSupport,
  currentSubscription,
  disablePush,
  enablePush,
  pushSupport,
} from '@/lib/push-client'

import {
  GetNotificationSettings,
  NotificationSettings,
  SaveNotificationPreferences,
} from '../../_actions/notifications'

export const settingsKey = ['notifications', 'settings'] as const

type DeviceState = {
  support: PushSupport
  permission: NotificationPermission | null
  subscribed: boolean
}

async function readDeviceState(): Promise<DeviceState> {
  const support = pushSupport()
  if (support !== 'supported')
    return { support, permission: null, subscribed: false }
  const subscription = await currentSubscription().catch(() => null)
  return {
    support,
    permission: Notification.permission,
    subscribed: Boolean(subscription),
  }
}

export default function NotificationSettingsCard() {
  const queryClient = useQueryClient()
  const query = useQuery({
    queryKey: settingsKey,
    queryFn: () => GetNotificationSettings(),
  })
  const [device, setDevice] = useState<DeviceState | null>(null)

  useEffect(() => {
    readDeviceState().then(setDevice)
  }, [])

  const save = useMutation({
    mutationFn: (prefs: NotificationSettings['preferences']) =>
      SaveNotificationPreferences(prefs),
    onSuccess: (data) => queryClient.setQueryData(settingsKey, data),
    onError: () => toast.error('Não foi possível salvar'),
  })

  const enable = useMutation({
    mutationFn: async () => {
      const key = query.data?.vapidPublicKey
      if (!key) throw new Error('sem chave')
      return enablePush(key)
    },
    onSuccess: async (permission) => {
      if (permission === 'granted')
        toast.success('Notificações ativadas neste aparelho')
      else toast.error('Permissão de notificação negada')
      setDevice(await readDeviceState())
      queryClient.invalidateQueries({ queryKey: settingsKey })
    },
    onError: () => toast.error('Não foi possível ativar as notificações'),
  })

  const disable = useMutation({
    mutationFn: () => disablePush(),
    onSuccess: async () => {
      toast.success('Notificações desativadas neste aparelho')
      setDevice(await readDeviceState())
      queryClient.invalidateQueries({ queryKey: settingsKey })
    },
    onError: () => toast.error('Aconteceu algo de errado'),
  })

  const data = query.data
  const prefs = data?.preferences

  function toggle(
    key: keyof NotificationSettings['preferences'],
    value: boolean,
  ) {
    if (!prefs) return
    save.mutate({ ...prefs, [key]: value })
  }

  return (
    <SkeletonWrapper isLoading={query.isLoading}>
      <Card>
        <CardHeader>
          <CardTitle>Onde receber os avisos</CardTitle>
          <CardDescription>
            Todo aviso aparece aqui na aba Notificações. Escolha também os
            canais abaixo. Cada aviso é enviado uma única vez, mesmo que você
            use o app em vários aparelhos.
          </CardDescription>
        </CardHeader>
        {data && prefs && (
          <CardContent className="flex flex-col gap-4">
            <Channel
              icon={<BellRing className="h-5 w-5 text-violet-500" />}
              title="Notificação no aparelho (web push)"
              description={
                data.devices > 0
                  ? `${data.devices} aparelho(s) inscrito(s)`
                  : 'Nenhum aparelho inscrito ainda'
              }
              checked={prefs.webPush}
              disabled={!data.available.web_push || save.isPending}
              unavailable={!data.available.web_push}
              onChange={(v) => toggle('webPush', v)}
            />
            {data.available.web_push && device && (
              <DevicePush
                device={device}
                busy={enable.isPending || disable.isPending}
                onEnable={() => enable.mutate()}
                onDisable={() => disable.mutate()}
              />
            )}
            <Separator />
            <Channel
              icon={<Mail className="h-5 w-5 text-sky-500" />}
              title="E-mail"
              description={data.email || 'Sem e-mail na conta'}
              checked={prefs.email}
              disabled={!data.available.email || !data.email || save.isPending}
              unavailable={!data.available.email}
              onChange={(v) => toggle('email', v)}
            />
            <Channel
              icon={<MessageSquareText className="h-5 w-5 text-amber-500" />}
              title="SMS"
              description={data.phone ? `Para ${data.phone}` : <NeedsPhone />}
              checked={prefs.sms}
              disabled={!data.available.sms || !data.phone || save.isPending}
              unavailable={!data.available.sms}
              onChange={(v) => toggle('sms', v)}
            />
            <Channel
              icon={<MessageCircle className="h-5 w-5 text-emerald-500" />}
              title="WhatsApp"
              description={data.phone ? `Para ${data.phone}` : <NeedsPhone />}
              checked={prefs.whatsapp}
              disabled={
                !data.available.whatsapp || !data.phone || save.isPending
              }
              unavailable={!data.available.whatsapp}
              onChange={(v) => toggle('whatsapp', v)}
            />
          </CardContent>
        )}
      </Card>
    </SkeletonWrapper>
  )
}

function NeedsPhone() {
  return (
    <>
      Vincule seu número em{' '}
      <Link href="/manage" className="underline">
        Gerenciar &gt; WhatsApp
      </Link>
    </>
  )
}

function Channel({
  icon,
  title,
  description,
  checked,
  disabled,
  unavailable,
  onChange,
}: {
  icon: React.ReactNode
  title: string
  description: React.ReactNode
  checked: boolean
  disabled: boolean
  unavailable: boolean
  onChange: (value: boolean) => void
}) {
  return (
    <div className="flex items-center gap-3">
      <div className="rounded-lg bg-muted p-2">{icon}</div>
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="text-sm font-medium">{title}</span>
        <span className="text-xs text-muted-foreground">
          {unavailable ? 'Ainda não configurado neste servidor' : description}
        </span>
      </div>
      <Switch
        checked={checked && !unavailable}
        disabled={disabled}
        onCheckedChange={onChange}
        aria-label={title}
      />
    </div>
  )
}

function DevicePush({
  device,
  busy,
  onEnable,
  onDisable,
}: {
  device: DeviceState
  busy: boolean
  onEnable: () => void
  onDisable: () => void
}) {
  const box =
    'ml-11 flex flex-col gap-2 rounded-lg border p-3 text-sm sm:flex-row sm:items-center sm:justify-between'

  if (device.support === 'ios-needs-install') {
    return (
      <div className={box}>
        <span className="flex items-start gap-2 text-muted-foreground">
          <Share className="mt-0.5 h-4 w-4 shrink-0" />
          No iPhone e no iPad, toque em Compartilhar e depois em “Adicionar à
          Tela de Início”. Abra o Budget Tracker pelo ícone e ative as
          notificações aqui.
        </span>
      </div>
    )
  }
  if (device.support === 'unsupported') {
    return (
      <div className={box}>
        <span className="text-muted-foreground">
          Este navegador não aceita notificações push.
        </span>
      </div>
    )
  }
  if (device.permission === 'denied') {
    return (
      <div className={box}>
        <span className="text-muted-foreground">
          As notificações estão bloqueadas neste navegador. Libere nas
          configurações do site (ícone ao lado do endereço) e recarregue a
          página.
        </span>
      </div>
    )
  }
  if (device.permission === 'granted' && device.subscribed) {
    return (
      <div className={box}>
        <span className="flex items-center gap-2">
          <Smartphone className="h-4 w-4 text-emerald-500" />
          Ativadas neste aparelho
        </span>
        <Button variant="outline" size="sm" disabled={busy} onClick={onDisable}>
          Desativar neste aparelho
        </Button>
      </div>
    )
  }
  return (
    <div className={box}>
      <span className="flex items-center gap-2 text-muted-foreground">
        <Smartphone className="h-4 w-4" />
        Este aparelho ainda não recebe notificações
      </span>
      <Button size="sm" disabled={busy} onClick={onEnable}>
        Permitir notificações
      </Button>
    </div>
  )
}
