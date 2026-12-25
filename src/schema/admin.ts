import { z } from 'zod'

import {
  countHashtags,
  MAX_CAPTION,
  MAX_HASHTAGS,
  MAX_KEYWORDS,
  MAX_MESSAGE_BYTES,
  MAX_PUBLIC_REPLIES,
  MAX_PUBLIC_REPLY,
  messageBytes,
} from '@/lib/instagram-text'

export const adminPeriods = [7, 30, 90] as const

const period = z.coerce
  .number()
  .refine((days) => (adminPeriods as readonly number[]).includes(days))
  .default(30)

export const AdminOverviewSchema = z.object({ period })

export const AdminSearchSchema = z.object({
  q: z
    .string()
    .trim()
    .max(100, 'max100' as const),
})
export type AdminSearchType = z.infer<typeof AdminSearchSchema>

export const AdminLeadsSchema = z.object({
  status: z.enum(['all', 'none', 'account', 'subscriber']).default('all'),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
})
export type AdminLeadStatus = z.output<typeof AdminLeadsSchema>['status']

export const AdminRemindersSchema = z.object({
  period,
  page: z.coerce.number().int().min(1).max(10_000).default(1),
})

export const AdminInstagramSchema = AdminRemindersSchema

export const InstagramReplySchema = z.object({
  keywords: z.array(z.string().trim().min(1).max(40)).min(1).max(MAX_KEYWORDS),
  message: z
    .string()
    .trim()
    .min(1)
    .refine((message) => messageBytes(message) <= MAX_MESSAGE_BYTES),
  publicReplies: z
    .array(z.string().trim().min(1).max(MAX_PUBLIC_REPLY))
    .max(MAX_PUBLIC_REPLIES),
})

const caption = z
  .string()
  .trim()
  .min(1)
  .max(MAX_CAPTION)
  .refine((text) => countHashtags(text) <= MAX_HASHTAGS)

/** Sem data, o post fica como rascunho. */
const scheduledAt = z.coerce.date().nullable()

export const InstagramPostSchema = z.object({
  id: z.string().uuid(),
  caption,
  scheduledAt,
})
export const MAX_NEW_POSTS = 30
export const NewInstagramPostsSchema = z
  .array(z.object({ videoUrl: z.string().url(), caption, scheduledAt }))
  .min(1)
  .max(MAX_NEW_POSTS)

/** O legendas.json que acompanha os vídeos, com a legenda de cada arquivo. */
export const CaptionFileSchema = z.array(
  z.object({ file: z.string(), caption }),
)

export const adminUserSorts = ['ai', 'transactions', 'recent'] as const

export const AdminUsersSchema = z.object({
  period,
  q: AdminSearchSchema.shape.q.default(''),
  sort: z.enum(adminUserSorts).default('ai'),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
})
