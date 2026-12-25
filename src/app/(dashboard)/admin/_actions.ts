'use server'

import { z } from 'zod'

import { isAdmin } from '@/lib/admin'
import { cloudinary } from '@/lib/cloudinary.config'
import { instagramConfig } from '@/lib/instagram-api'
import { editable, syncConnectedPosts } from '@/lib/instagram-posts'
import { getInstagramSettings, SETTINGS_ID } from '@/lib/instagram-replies'
import { prisma } from '@/lib/prisma'
import {
  InstagramPostSchema,
  InstagramReplySchema,
  NewInstagramPostsSchema,
} from '@/schema/admin'

export async function saveInstagramReply(
  input: z.input<typeof InstagramReplySchema>,
) {
  if (!(await isAdmin())) throw new Error('Acesso negado.')
  const values = InstagramReplySchema.parse(input)
  await prisma.instagramReplySettings.upsert({
    where: { id: SETTINGS_ID },
    create: { id: SETTINGS_ID, ...values },
    update: values,
  })
}

export async function setInstagramReplyEnabled(input: boolean) {
  if (!(await isAdmin())) throw new Error('Acesso negado.')
  const enabled = z.boolean().parse(input)
  // desligar funciona sempre, mesmo com a integração fora do ar
  if (enabled && !instagramConfig())
    throw new Error('Integração com o Instagram não configurada.')
  const { keywords, message, publicReplies } = await getInstagramSettings()
  // comentários de antes já podem ter sido respondidos por outra automação
  const enabledAt = enabled ? new Date() : null
  await prisma.instagramReplySettings.upsert({
    where: { id: SETTINGS_ID },
    create: {
      id: SETTINGS_ID,
      enabled,
      enabledAt,
      keywords,
      message,
      publicReplies,
    },
    update: { enabled, enabledAt },
  })
}

const VIDEO_FOLDER = 'instagram'
const videoPrefix = () =>
  `https://res.cloudinary.com/${process.env.CLOUDINARY_CLOUD_NAME}/video/upload/`

/** Autoriza o navegador a mandar um vídeo direto ao Cloudinary, sem passar pela Vercel. */
export async function signVideoUpload() {
  if (!(await isAdmin())) throw new Error('Acesso negado.')
  const { cloud_name, api_key, api_secret } = cloudinary.config()
  if (!cloud_name || !api_key || !api_secret)
    throw new Error('Cloudinary não configurado.')
  const fields = {
    public_id: `${VIDEO_FOLDER}/${crypto.randomUUID()}`,
    timestamp: String(Math.round(Date.now() / 1000)),
  }
  return {
    url: `https://api.cloudinary.com/v1_1/${cloud_name}/video/upload`,
    fields: {
      ...fields,
      api_key,
      signature: cloudinary.utils.api_sign_request(fields, api_secret),
    },
  }
}

const statusFor = (scheduledAt: Date | null) =>
  scheduledAt ? 'scheduled' : 'draft'

export async function addInstagramPosts(
  input: z.input<typeof NewInstagramPostsSchema>,
) {
  if (!(await isAdmin())) throw new Error('Acesso negado.')
  const posts = NewInstagramPostsSchema.parse(input)
  if (posts.some(({ videoUrl }) => !videoUrl.startsWith(videoPrefix())))
    throw new Error('Vídeo fora do Cloudinary do app.')
  await prisma.instagramPost.createMany({
    data: posts.map((post) => ({
      ...post,
      status: statusFor(post.scheduledAt),
    })),
  })
}

export async function saveInstagramPost(
  input: z.input<typeof InstagramPostSchema>,
) {
  if (!(await isAdmin())) throw new Error('Acesso negado.')
  const { id, caption, scheduledAt } = InstagramPostSchema.parse(input)
  const { count } = await prisma.instagramPost.updateMany({
    where: { id, status: editable },
    data: {
      caption,
      scheduledAt,
      status: statusFor(scheduledAt),
      error: null,
    },
  })
  if (!count) throw new Error('O post já está sendo publicado.')
}

export async function deleteInstagramPost(input: string) {
  if (!(await isAdmin())) throw new Error('Acesso negado.')
  const id = z.string().uuid().parse(input)
  const post = await prisma.instagramPost.findUnique({
    where: { id },
    select: { videoUrl: true },
  })
  const { count } = await prisma.instagramPost.deleteMany({
    where: { id, status: editable },
  })
  if (!count) throw new Error('O post já está sendo publicado.')
  const video = post?.videoUrl?.match(/\/(instagram\/[\w-]+)\.\w+$/)?.[1]
  // o post já saiu da fila: se o vídeo ficar no Cloudinary, nada quebra
  if (video)
    await cloudinary.uploader
      .destroy(video, { resource_type: 'video' })
      .catch(() => null)
}

export async function syncInstagram() {
  if (!(await isAdmin())) throw new Error('Acesso negado.')
  return syncConnectedPosts()
}
