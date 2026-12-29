import 'server-only'
import type { Prisma } from '@prisma/client'
import { z } from 'zod'

import { prisma } from '@/lib/prisma'
import {
  areFriends,
  nameOf,
  personFields,
  SocialError,
  toPerson,
} from '@/lib/social'
import { notifyPeople } from '@/lib/social-notify'
import {
  returnedItems,
  sharedItemSchema,
  type SendItemsInput,
} from '@/schema/item-share'

const itemsOf = (entries: unknown) => z.array(sharedItemSchema).parse(entries)
/** Quantos envios aparecem na tela, do mais novo para o mais antigo. */
const SHOWN = 30

export async function sendItems(
  userId: string,
  { friendId, issuer, note, entries }: SendItemsInput,
) {
  if (friendId && !(await areFriends(userId, friendId)))
    throw new SocialError('notFriend')
  const settings = await prisma.userSettings.findUnique({
    where: { userId },
    select: { currency: true },
  })
  const share = await prisma.itemShare.create({
    data: {
      senderId: userId,
      recipientId: friendId,
      issuer: issuer || null,
      note: note || null,
      currency: settings?.currency || 'BRL',
      entries,
    },
  })
  if (friendId)
    await notifyPeople(
      [friendId],
      {
        event: 'items_new',
        person: await nameOf(userId),
        count: entries.length,
      },
      share.id,
    )
  return share.id
}

/** O que recebi e ainda posso decidir, e o que enviei. */
export async function itemShares(userId: string) {
  const [received, sent] = await Promise.all([
    prisma.itemShare.findMany({
      where: { recipientId: userId, status: 'pending' },
      orderBy: { createdAt: 'desc' },
      include: { sender: { select: personFields } },
    }),
    prisma.itemShare.findMany({
      where: { senderId: userId },
      orderBy: { createdAt: 'desc' },
      take: SHOWN,
      include: { recipient: { select: personFields } },
    }),
  ])
  return {
    received: received.map((share) => ({
      id: share.id,
      person: toPerson(share.sender),
      issuer: share.issuer,
      currency: share.currency,
      note: share.note,
      seen: share.seenAt !== null,
      items: itemsOf(share.entries).map((item, index) => ({ ...item, index })),
    })),
    sent: sent.map((share) => {
      const items = itemsOf(share.entries).map((item, index) => ({
        ...item,
        index,
      }))
      const back = new Set(returnedItems({ ...share, count: items.length }))
      return {
        id: share.id,
        person: share.recipient && toPerson(share.recipient),
        issuer: share.issuer,
        currency: share.currency,
        status: share.status as 'pending' | 'applied' | 'declined',
        seen: share.seenAt !== null,
        applied: share.applied.length,
        count: items.length,
        total: items.reduce((sum, { amount }) => sum + amount, 0),
        /** Itens que voltaram e posso lançar para mim. */
        items: items.filter(({ index }) => back.has(index)),
      }
    }),
  }
}
export type ItemShares = Awaited<ReturnType<typeof itemShares>>

export async function markItemsSeen(userId: string, id: string) {
  await prisma.itemShare.updateMany({
    where: { id, recipientId: userId, seenAt: null },
    data: { seenAt: new Date() },
  })
}

export async function declineItems(userId: string, id: string) {
  const { count } = await prisma.itemShare.updateMany({
    where: { id, recipientId: userId, status: 'pending' },
    data: { status: 'declined' },
  })
  if (!count) throw new SocialError('changed')
  const share = await prisma.itemShare.findUniqueOrThrow({ where: { id } })
  await notifyPeople(
    [share.senderId],
    {
      event: 'items_declined',
      person: await nameOf(userId),
      count: itemsOf(share.entries).length,
    },
    id,
  )
}

/** Quem enviou cancela o que está em aberto ou limpa o que já foi decidido. */
export async function deleteItems(userId: string, id: string) {
  await prisma.itemShare.deleteMany({ where: { id, senderId: userId } })
}

/**
 * Reserva os itens para quem os vai lançar: quem recebeu ou, no que voltou,
 * quem enviou. Duas telas abertas não conseguem lançar os mesmos itens.
 */
export async function claimItems(
  userId: string,
  id: string,
  indexes: number[],
) {
  const share = await prisma.itemShare.findFirst({
    where: { id, OR: [{ recipientId: userId }, { senderId: userId }] },
  })
  if (!share) throw new SocialError('notFound')
  const items = itemsOf(share.entries)
  const mine = share.recipientId === userId
  const allowed = new Set(
    mine
      ? items.map((_, index) => index)
      : returnedItems({ ...share, count: items.length }),
  )
  if (!indexes.every((index) => allowed.has(index)))
    throw new SocialError('changed')
  const change: Prisma.ItemShareUpdateManyArgs = mine
    ? {
        where: { id, status: 'pending' },
        data: { status: 'applied', applied: indexes, seenAt: new Date() },
      }
    : {
        where: {
          id,
          senderTook: false,
          status: { in: ['applied', 'declined'] },
        },
        data: { senderTook: true },
      }
  const { count } = await prisma.itemShare.updateMany(change)
  if (!count) throw new SocialError('changed')
  return {
    share,
    items,
    /** Os lançamentos falharam: os itens voltam a esperar uma decisão. */
    release: () =>
      prisma.itemShare.update({
        where: { id },
        data: mine ? { status: 'pending', applied: [] } : { senderTook: false },
      }),
    done: async () => {
      if (mine)
        await notifyPeople(
          [share.senderId],
          {
            event: 'items_applied',
            person: await nameOf(userId),
            count: indexes.length,
            of: items.length,
          },
          id,
        )
    },
  }
}
