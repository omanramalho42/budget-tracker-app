import 'server-only'

import { inngest } from '@/lib/inngest/client'
import { prisma } from '@/lib/prisma'

import { channelsFor, deliverChannel } from './channels'

export type NotificationKind =
  | 'budget_activated'
  | 'budget_warning'
  | 'budget_exceeded'

export const NOTIFICATION_CREATED_EVENT = 'app/notification.created'

type NewNotification = {
  userId: string
  kind: NotificationKind
  title: string
  body: string
  url?: string
  /** identifica o aviso: a mesma chave nunca gera um segundo aviso */
  dedupeKey: string
}

/**
 * Cria o aviso uma única vez. Se outro lançamento, aparelho ou processo já
 * criou o aviso com a mesma chave, devolve null e nada é enviado.
 */
export async function createNotification(input: NewNotification) {
  try {
    return await prisma.notification.create({
      data: {
        userId: input.userId,
        kind: input.kind,
        title: input.title,
        body: input.body,
        url: input.url ?? null,
        dedupeKey: input.dedupeKey,
      },
    })
  } catch (error) {
    if ((error as { code?: string })?.code === 'P2002') return null
    throw error
  }
}

/** Entrega o aviso nos canais do usuário, cada canal no máximo uma vez. */
export async function deliverNotification(notificationId: string) {
  const notification = await prisma.notification.findUnique({
    where: { id: notificationId },
    select: { userId: true },
  })
  if (!notification) return
  const channels = await channelsFor(notification.userId)
  await Promise.allSettled(
    channels.map((channel) => deliverChannel(notificationId, channel)),
  )
}

/**
 * Agenda a entrega pelo Inngest (com novas tentativas). Sem Inngest
 * configurado, entrega na hora.
 */
export async function dispatchNotification(notificationId: string) {
  try {
    await inngest.send({
      name: NOTIFICATION_CREATED_EVENT,
      data: { notificationId },
    })
  } catch (error) {
    console.error(
      'Inngest indisponível, entregando o aviso na hora:',
      (error as Error)?.message,
    )
    await deliverNotification(notificationId)
  }
}

export async function notify(input: NewNotification) {
  const notification = await createNotification(input)
  if (notification) await dispatchNotification(notification.id)
  return notification
}
