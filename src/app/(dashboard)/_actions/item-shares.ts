'use server'

import { z } from 'zod'

import { importCardInvoice } from './invoice'
import { getNotificationUserId } from '@/lib/notifications'
import { prisma } from '@/lib/prisma'
import * as shares from '@/lib/item-shares'
import { SocialError } from '@/lib/social'
import {
  sendItemsSchema,
  takeItemsSchema,
  type SendItemsInput,
  type TakeItemsInput,
} from '@/schema/item-share'

import type { SocialResult } from './social'

const id = z.string().uuid()

async function run<T>(
  work: (userId: string) => Promise<T>,
): Promise<SocialResult<T>> {
  try {
    const userId = await getNotificationUserId()
    if (!userId) throw new Error('Sign in again')
    return { ok: true, data: await work(userId) }
  } catch (error) {
    if (error instanceof SocialError) return { ok: false, error: error.code }
    if (error instanceof z.ZodError) return { ok: false, error: 'invalid' }
    console.error('Falha nos itens compartilhados.', error)
    return { ok: false, error: 'failed' }
  }
}

export async function GetItemShares() {
  const userId = await getNotificationUserId()
  return userId ? shares.itemShares(userId) : { received: [], sent: [] }
}

export async function SendItems(input: SendItemsInput) {
  return run((userId) => shares.sendItems(userId, sendItemsSchema.parse(input)))
}

export async function MarkItemsSeen(share: string) {
  return run((userId) => shares.markItemsSeen(userId, id.parse(share)))
}

export async function DeclineItems(share: string) {
  return run((userId) => shares.declineItems(userId, id.parse(share)))
}

export async function DeleteItems(share: string) {
  return run((userId) => shares.deleteItems(userId, id.parse(share)))
}

/** Lança os itens escolhidos na conta de quem está usando. */
export async function TakeItems(input: TakeItemsInput) {
  return run(async (userId) => {
    const { id: shareId, accountId, picks } = takeItemsSchema.parse(input)
    const share = await prisma.itemShare.findUnique({
      where: { id: shareId },
      select: { currency: true },
    })
    if (!share) throw new SocialError('notFound')
    const [settings, account] = await Promise.all([
      prisma.userSettings.findUnique({
        where: { userId },
        select: { currency: true },
      }),
      accountId
        ? prisma.bankAccount.findFirst({ where: { id: accountId, userId } })
        : null,
    ])
    if (accountId && !account) throw new SocialError('notFound')
    // o app não converte moedas: o valor entraria errado
    if ((account?.currency ?? settings?.currency ?? 'BRL') !== share.currency)
      throw new SocialError('currency')

    const claimed = await shares.claimItems(
      userId,
      shareId,
      picks.map(({ index }) => index),
    )
    const release = async () => {
      await claimed.release()
      throw new SocialError('failed')
    }
    try {
      // a foto e os totais da fatura são de quem enviou e não vêm junto
      const result = await importCardInvoice({
        accountId,
        issuer: claimed.share.issuer,
        imageUrls: [],
        entries: picks.map(({ index, category }) => ({
          ...claimed.items[index],
          category,
        })),
      })
      if (!result.ok) return await release()
      await claimed.done()
      return { created: result.data.created, skipped: result.data.skipped }
    } catch (error) {
      if (error instanceof SocialError) throw error
      console.error('Falha ao lançar itens compartilhados.', error)
      return release()
    }
  })
}
