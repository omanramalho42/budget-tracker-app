import 'server-only'
import type { z } from 'zod'

import { daysOf, PAGE_SIZE, startOf } from '@/lib/admin-metrics'
import {
  instagramConfig,
  sendPrivateReply,
  type InstagramComment,
} from '@/lib/instagram-api'
import {
  DEFAULT_KEYWORDS,
  DEFAULT_MESSAGE,
  findKeyword,
  personalize,
} from '@/lib/instagram-text'
import { prisma } from '@/lib/prisma'
import type { AdminInstagramSchema } from '@/schema/admin'

/** Quem comenta várias vezes seguidas recebe um direct só. */
const REPEAT_AFTER_MS = 86_400_000

export const SETTINGS_ID = 'default'

export async function getInstagramSettings() {
  const saved = await prisma.instagramReplySettings.findUnique({
    where: { id: SETTINGS_ID },
    select: { enabled: true, keywords: true, message: true },
  })
  return (
    saved ?? {
      enabled: false,
      keywords: DEFAULT_KEYWORDS,
      message: DEFAULT_MESSAGE,
    }
  )
}

/** Chamado um comentário de cada vez: é o que impede dois directs à mesma pessoa. */
export async function replyToComment({ id, text, from }: InstagramComment) {
  const config = instagramConfig()
  // lido de novo aqui: o admin pode ter desligado depois do aviso da Meta
  const settings = await getInstagramSettings()
  const keyword = findKeyword(text, settings.keywords)
  if (!config || !settings.enabled || !keyword) return 'skipped'

  const known = await prisma.instagramReply.findUnique({
    where: { commentId: id },
    select: { status: true },
  })
  // "sending" é uma tentativa que falhou no meio e pode continuar
  if (known && known.status !== 'sending') return 'skipped'
  if (!known) {
    const recent = await prisma.instagramReply.findFirst({
      where: {
        recipientId: from.id,
        status: { in: ['sending', 'sent'] },
        createdAt: { gte: new Date(Date.now() - REPEAT_AFTER_MS) },
      },
      select: { commentId: true },
    })
    const status = recent ? 'repeated' : 'sending'
    await prisma.instagramReply.create({
      data: {
        commentId: id,
        recipientId: from.id,
        username: from.username,
        keyword,
        status,
      },
    })
    if (recent) return status
  }

  const error = await sendPrivateReply(
    config,
    id,
    personalize(settings.message, from.username),
  )
  const status = error ? 'failed' : 'sent'
  await prisma.instagramReply.update({
    where: { commentId: id },
    data: { status, error },
  })
  return status
}

/** As tentativas acabaram sem resposta da Meta. */
export const giveUpReply = (commentId: string) =>
  prisma.instagramReply.updateMany({
    where: { commentId, status: 'sending' },
    data: { status: 'failed', error: 'unavailable' },
  })

export async function getAdminInstagram({
  period,
  page,
}: z.output<typeof AdminInstagramSchema>) {
  const where = { createdAt: { gte: startOf(daysOf(period)) } }
  const [settings, groups, replies] = await Promise.all([
    getInstagramSettings(),
    prisma.instagramReply.groupBy({ by: ['status'], where, _count: true }),
    prisma.instagramReply.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { commentId: 'desc' }],
      take: PAGE_SIZE,
      skip: (page - 1) * PAGE_SIZE,
      select: {
        commentId: true,
        username: true,
        keyword: true,
        status: true,
        error: true,
        createdAt: true,
      },
    }),
  ])
  const count = (status: string) =>
    groups.find((group) => group.status === status)?._count ?? 0
  const total = groups.reduce((sum, group) => sum + group._count, 0)
  return {
    settings,
    configured: instagramConfig() !== null,
    sent: count('sent'),
    failed: count('failed'),
    pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    replies: replies.map((reply) => ({
      ...reply,
      createdAt: reply.createdAt.toISOString(),
    })),
  }
}

export type AdminInstagram = Awaited<ReturnType<typeof getAdminInstagram>>
