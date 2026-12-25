import 'server-only'
import type { z } from 'zod'

import { daysOf, PAGE_SIZE, startOf } from '@/lib/admin-metrics'
import {
  instagramConfig,
  listComments,
  listMedia,
  replyInPublic,
  sendPrivateReply,
  type InstagramComment,
} from '@/lib/instagram-api'
import {
  DEFAULT_KEYWORDS,
  DEFAULT_MESSAGE,
  DEFAULT_PUBLIC_REPLIES,
  findKeyword,
  personalize,
} from '@/lib/instagram-text'
import { instagramAccount } from '@/lib/instagram-token'
import { prisma } from '@/lib/prisma'
import type { AdminInstagramSchema } from '@/schema/admin'

/** Quem comenta várias vezes seguidas recebe um direct só. */
const REPEAT_AFTER_MS = 86_400_000

export const SETTINGS_ID = 'default'

export async function getInstagramSettings() {
  const saved = await prisma.instagramReplySettings.findUnique({
    where: { id: SETTINGS_ID },
    select: {
      enabled: true,
      enabledAt: true,
      keywords: true,
      message: true,
      publicReplies: true,
    },
  })
  return (
    saved ?? {
      enabled: false,
      enabledAt: null,
      keywords: DEFAULT_KEYWORDS,
      message: DEFAULT_MESSAGE,
      publicReplies: DEFAULT_PUBLIC_REPLIES,
    }
  )
}

/** Chamado um comentário de cada vez: é o que impede dois directs à mesma pessoa. */
export async function replyToComment({
  id,
  text,
  from,
  media,
}: InstagramComment) {
  const account = await instagramAccount()
  // lido de novo aqui: o admin pode ter desligado depois do aviso da Meta
  const settings = await getInstagramSettings()
  const keyword = findKeyword(text, settings.keywords)
  if (!account || !settings.enabled || !keyword) return 'skipped'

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
        mediaId: media?.id,
      },
    })
    if (recent) return status
  }

  const error = await sendPrivateReply(
    account,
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

/**
 * Resposta pública depois do direct. Em rodízio, para dois comentários seguidos
 * não receberem o mesmo texto. Não é repetida se falhar: sairiam duas.
 */
export async function replyPublicly({ id, from }: InstagramComment) {
  const account = await instagramAccount()
  const { enabled, publicReplies } = await getInstagramSettings()
  if (!account || !enabled || !publicReplies.length) return
  const { createdAt } = await prisma.instagramReply.findUniqueOrThrow({
    where: { commentId: id },
    select: { createdAt: true },
  })
  // a posição na fila não muda, mesmo com dois directs enviados antes das respostas
  const position = await prisma.instagramReply.count({
    where: { status: { not: 'repeated' }, createdAt: { lte: createdAt } },
  })
  const text = publicReplies[position % publicReplies.length]
  const publicError = await replyInPublic(
    account,
    id,
    personalize(text, from.username),
  ).catch(() => 'unavailable')
  if (publicError)
    await prisma.instagramReply.update({
      where: { commentId: id },
      data: { publicError },
    })
}

/** Posts conferidos a cada vez, dos mais novos aos mais antigos. */
const WATCHED_POSTS = 20

/**
 * Comentários com palavra-chave ainda sem resposta. O aviso da Meta exige acesso
 * avançado, então o app também procura por conta própria.
 */
export async function findUnanswered() {
  const [account, settings] = await Promise.all([
    instagramAccount(),
    getInstagramSettings(),
  ])
  if (!account || !settings.enabled || !settings.enabledAt) return []
  const since = new Date(
    Math.max(settings.enabledAt.getTime(), Date.now() - REPEAT_AFTER_MS),
  )
  const comments: InstagramComment[] = []
  for (const media of await listMedia(account, WATCHED_POSTS))
    if (media.comments_count !== 0)
      comments.push(...(await listComments(account, media.id, since)))
  const asked = comments.filter(({ text }) =>
    findKeyword(text, settings.keywords),
  )
  const known = await prisma.instagramReply.findMany({
    where: { commentId: { in: asked.map(({ id }) => id) } },
    select: { commentId: true },
  })
  const answered = new Set(known.map(({ commentId }) => commentId))
  return asked.filter(({ id }) => !answered.has(id))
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
        publicError: true,
        createdAt: true,
      },
    }),
  ])
  const count = (status: string) =>
    groups.find((group) => group.status === status)?._count ?? 0
  const total = groups.reduce((sum, group) => sum + group._count, 0)
  const { enabledAt: _, ...shown } = settings
  return {
    settings: shown,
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
