import 'server-only'

import {
  createReel,
  instagramConfig,
  listMedia,
  mediaInsights,
  publishReel,
  reelStatus,
  type InstagramAccount,
  type InstagramMedia,
} from '@/lib/instagram-api'
import { askedKeyword } from '@/lib/instagram-text'
import { instagramAccount } from '@/lib/instagram-token'
import { prisma } from '@/lib/prisma'

/** Posts mais novos do perfil que têm os números atualizados. */
const SYNCED_POSTS = 50
const INSIGHTS_AT_ONCE = 5

/** Situações em que o post ainda pode ser editado, agendado ou apagado. */
export const editable = { in: ['draft', 'scheduled', 'failed'] }

async function connected() {
  const account = await instagramAccount()
  if (!account) throw new Error('Integração com o Instagram não configurada.')
  return account
}

/** Sem conexão na hora marcada, o post não sai depois junto com os outros. */
const LATE_AFTER_MS = 3 * 3_600_000
/** Uma publicação leva minutos. Reservado há mais tempo que isso, o post se perdeu. */
const LOST_AFTER_MS = 3_600_000

/** Reserva os posts da hora: cada um sai de "scheduled" uma vez só. */
export async function claimDuePosts(now = new Date()) {
  if (!instagramConfig()) return []
  // a reserva foi gravada, mas o aviso para publicar não saiu: volta para a fila
  await prisma.instagramPost.updateMany({
    where: {
      status: 'publishing',
      claimedAt: { lt: new Date(now.getTime() - LOST_AFTER_MS) },
    },
    data: { status: 'scheduled' },
  })
  await prisma.instagramPost.updateMany({
    where: {
      status: 'scheduled',
      scheduledAt: { lt: new Date(now.getTime() - LATE_AFTER_MS) },
    },
    data: { status: 'failed', error: 'late' },
  })
  const claimed = await prisma.instagramPost.updateManyAndReturn({
    where: { status: 'scheduled', scheduledAt: { lte: now } },
    data: { status: 'publishing', claimedAt: now, error: null },
    select: { id: true },
  })
  return claimed.map(({ id }) => id)
}

/** Entrega o vídeo à Meta e devolve o código do envio. */
export async function preparePost(id: string) {
  const account = await connected()
  const post = await prisma.instagramPost.findUniqueOrThrow({ where: { id } })
  // uma tentativa anterior pode ter publicado e caído antes de anotar
  if (
    post.containerId &&
    (await reelStatus(account, post.containerId)) === 'PUBLISHED'
  )
    return post.containerId
  if (!post.videoUrl) throw new Error('Post sem vídeo.')
  const containerId = await createReel(account, post.videoUrl, post.caption)
  await prisma.instagramPost.update({ where: { id }, data: { containerId } })
  return containerId
}

export const checkPost = async (containerId: string) =>
  reelStatus(await connected(), containerId)

/** Publica o vídeo já preparado. Devolve o motivo quando ele não pode mais sair. */
export async function publishPost(id: string, containerId: string) {
  const account = await connected()
  const post = await prisma.instagramPost.findUniqueOrThrow({ where: { id } })
  // já publicado, ou retomado por outra tentativa com outro envio
  if (post.status !== 'publishing' || post.containerId !== containerId)
    return null
  // a resposta de uma tentativa anterior pode ter se perdido depois de publicar
  const lost = (await reelStatus(account, containerId)) === 'PUBLISHED'
  if (
    !lost &&
    post.scheduledAt &&
    post.scheduledAt.getTime() < Date.now() - LATE_AFTER_MS
  )
    return 'late'
  const mediaId = lost ? null : await publishReel(account, containerId)
  await prisma.instagramPost.update({
    where: { id },
    data: { status: 'published', publishedAt: new Date() },
  })
  if (mediaId) await linkMedia(id, mediaId)
  else await linkLostPosts(await listMedia(account, SYNCED_POSTS))
  return null
}

/** Junta o post da fila com o do perfil, que a atualização pode ter visto antes. */
const linkMedia = (id: string, mediaId: string) =>
  prisma.$transaction([
    prisma.instagramPost.deleteMany({ where: { mediaId, videoUrl: null } }),
    prisma.instagramPost.update({ where: { id }, data: { mediaId } }),
  ])

/**
 * Acha no perfil os posts publicados cuja resposta se perdeu. A Meta não diz de
 * qual envio veio cada post, então só junta quando a legenda aponta um único,
 * ainda sem dono. Na dúvida, o post fica sem números, e não com os de outro.
 */
async function linkLostPosts(media: InstagramMedia[]) {
  const lost = await prisma.instagramPost.findMany({
    where: { status: 'published', mediaId: null },
    select: { id: true, caption: true, createdAt: true },
  })
  if (!lost.length) return
  const owned = await prisma.instagramPost.findMany({
    where: {
      mediaId: { in: media.map(({ id }) => id) },
      videoUrl: { not: null },
    },
    select: { mediaId: true },
  })
  const taken = new Set(owned.map(({ mediaId }) => mediaId))
  const sameCaption = (a: { caption: string }, b: { caption: string }) =>
    a.caption.trim() === b.caption.trim()
  for (const post of lost) {
    const found = media.filter(
      (item) =>
        !taken.has(item.id) &&
        sameCaption(item, post) &&
        new Date(item.timestamp) >= post.createdAt,
    )
    if (
      found.length === 1 &&
      lost.filter((other) => sameCaption(other, post)).length === 1
    )
      await linkMedia(post.id, found[0].id)
  }
}

export const failPost = (id: string, error: string) =>
  prisma.instagramPost.updateMany({
    where: { id, status: 'publishing' },
    data: { status: 'failed', error },
  })

/** Traz os posts do perfil e os números de cada um. */
export async function syncPosts(account: InstagramAccount) {
  const media = await listMedia(account, SYNCED_POSTS)
  await linkLostPosts(media)
  for (let start = 0; start < media.length; start += INSIGHTS_AT_ONCE)
    await Promise.all(
      media.slice(start, start + INSIGHTS_AT_ONCE).map(async (item) => {
        const data = {
          caption: item.caption,
          permalink: item.permalink,
          thumbnailUrl:
            item.thumbnail_url ??
            (item.media_type === 'VIDEO' ? undefined : item.media_url),
          publishedAt: new Date(item.timestamp),
          likes: item.like_count,
          comments: item.comments_count,
          // número que a Meta não mandou agora não apaga o anterior
          ...(await mediaInsights(account, item.id)),
          syncedAt: new Date(),
        }
        await prisma.instagramPost.upsert({
          where: { mediaId: item.id },
          create: { mediaId: item.id, status: 'published', ...data },
          update: data,
        })
      }),
    )
  return media.length
}

export async function syncConnectedPosts() {
  const account = await instagramAccount()
  return account ? syncPosts(account) : 0
}

export async function getAdminPosts() {
  const [queue, published] = await Promise.all([
    prisma.instagramPost.findMany({
      where: { status: { not: 'published' } },
      orderBy: [{ scheduledAt: 'asc' }, { createdAt: 'asc' }],
      select: {
        id: true,
        videoUrl: true,
        caption: true,
        status: true,
        scheduledAt: true,
        error: true,
      },
    }),
    prisma.instagramPost.findMany({
      where: { status: 'published' },
      orderBy: { publishedAt: 'desc' },
      take: SYNCED_POSTS,
      select: {
        id: true,
        mediaId: true,
        caption: true,
        permalink: true,
        thumbnailUrl: true,
        publishedAt: true,
        views: true,
        reach: true,
        likes: true,
        comments: true,
        saved: true,
        shares: true,
        syncedAt: true,
      },
    }),
  ])
  const directs = await prisma.instagramReply.groupBy({
    by: ['mediaId'],
    where: {
      status: 'sent',
      mediaId: { in: published.flatMap(({ mediaId }) => mediaId ?? []) },
    },
    _count: true,
  })
  const synced = published.flatMap(({ syncedAt }) => syncedAt?.getTime() ?? [])
  return {
    configured: instagramConfig() !== null,
    syncedAt: synced.length
      ? new Date(Math.max(...synced)).toISOString()
      : null,
    queue: queue.map((post) => ({
      ...post,
      scheduledAt: post.scheduledAt?.toISOString() ?? null,
    })),
    published: published.map(({ mediaId, syncedAt: _, ...post }) => ({
      ...post,
      publishedAt: post.publishedAt?.toISOString() ?? null,
      keyword: askedKeyword(post.caption),
      directs:
        directs.find((group) => mediaId && group.mediaId === mediaId)?._count ??
        0,
    })),
  }
}

export type AdminPosts = Awaited<ReturnType<typeof getAdminPosts>>
