import { z } from 'zod'

export const adminPeriods = [7, 30, 90] as const

const period = z.coerce
  .number()
  .refine((days) => (adminPeriods as readonly number[]).includes(days))
  .default(30)

export const AdminOverviewSchema = z.object({ period })

export const AdminSearchSchema = z.object({
  q: z.string().trim().max(100, 'max100' as const),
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

export const adminUserSorts = ['ai', 'transactions', 'recent'] as const

export const AdminUsersSchema = z.object({
  period,
  q: AdminSearchSchema.shape.q.default(''),
  sort: z.enum(adminUserSorts).default('ai'),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
})
