import { z } from 'zod'

export const CategoryBudgetSchema = z.object({
  categoryId: z.string().uuid(),
  amount: z.coerce
    .number()
    .positive('Informe um valor maior que zero')
    .max(1_000_000_000),
  alertPercent: z.coerce.number().int().min(50).max(99),
})

export type CategoryBudgetSchemaType = z.infer<typeof CategoryBudgetSchema>

export const NotificationPreferenceSchema = z.object({
  webPush: z.boolean(),
  email: z.boolean(),
  sms: z.boolean(),
  whatsapp: z.boolean(),
})

export type NotificationPreferenceSchemaType = z.infer<
  typeof NotificationPreferenceSchema
>

export const PushSubscriptionSchema = z.object({
  endpoint: z.string().url().max(2048).startsWith('https://'),
  keys: z.object({
    p256dh: z.string().min(1).max(512),
    auth: z.string().min(1).max(512),
  }),
  userAgent: z.string().max(512).optional(),
})

export type PushSubscriptionSchemaType = z.infer<typeof PushSubscriptionSchema>
