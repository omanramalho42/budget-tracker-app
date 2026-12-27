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
  name: z.string().trim().min(1, 'goalName' as const).max(60),
  icon: z.string().max(20).default('🐷'),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .default('#ec4899'),
  targetAmount: z.coerce
    .number()
    .positive('targetPositive')
    .max(1_000_000_000),
  targetDate: z.coerce.date().optional().nullable(),
  // rendimento simulado, em % do CDI; vazio, o objetivo não rende
  cdiPercent: z.coerce
    .number()
    .min(1, 'cdiRange')
    .max(300, 'cdiRange')
    .optional()
    .nullable(),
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
  // guardar, retirar ou registrar o rendimento; o valor é sempre positivo
  kind: z.enum(['deposit', 'withdraw', 'yield']),
  // centavos inteiros: evita saldos fracionados como 0,0005
  amount: z.coerce
    .number()
    .max(1_000_000_000)
    .transform((v) => Math.round(v * 100) / 100)
    .refine((v) => v >= 0.01, 'amountPositive' as const),
  note: z.string().trim().max(120).optional(),
  // no rendimento, a simulação que a pessoa viu ao confirmar
  revision: z.string().max(100_000).optional(),
})
export type SavingsMovementSchemaType = z.infer<typeof SavingsMovementSchema>

export const GoalIdSchema = z.object({ id: z.string().uuid() })
