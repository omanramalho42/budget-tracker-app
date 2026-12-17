import { z } from 'zod'

export const GOAL_COLORS = [
  '#ec4899',
  '#8b5cf6',
  '#3b82f6',
  '#10b981',
  '#f59e0b',
  '#ef4444',
  '#14b8a6',
  '#64748b',
] as const

export const SavingsGoalSchema = z.object({
  name: z.string().trim().min(1, 'Dê um nome ao objetivo').max(60),
  icon: z.string().max(20).default('🐷'),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .default('#ec4899'),
  targetAmount: z.coerce
    .number()
    .positive('A meta precisa ser maior que zero')
    .max(1_000_000_000),
  targetDate: z.coerce.date().optional().nullable(),
})
export type SavingsGoalSchemaType = z.infer<typeof SavingsGoalSchema>

export const UpdateSavingsGoalSchema = SavingsGoalSchema.extend({
  id: z.string().uuid(),
})
export type UpdateSavingsGoalSchemaType = z.infer<
  typeof UpdateSavingsGoalSchema
>

export const SavingsMovementSchema = z.object({
  goalId: z.string().uuid(),
  // guardar ou retirar; o valor é sempre informado positivo
  kind: z.enum(['deposit', 'withdraw']),
  // centavos inteiros: evita saldos fracionados como 0,0005
  amount: z.coerce
    .number()
    .max(1_000_000_000)
    .transform((v) => Math.round(v * 100) / 100)
    .refine((v) => v >= 0.01, 'Informe um valor maior que zero'),
  note: z.string().trim().max(120).optional(),
})
export type SavingsMovementSchemaType = z.infer<typeof SavingsMovementSchema>

export const GoalIdSchema = z.object({ id: z.string().uuid() })
