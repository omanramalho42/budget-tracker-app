import { isPossiblePhoneNumber } from "libphonenumber-js/min";
import { z } from "zod";

import { parsePhone } from "@/lib/lead-gifts";
import {
  DAYS_BEFORE,
  DEBTOR_CHANNELS,
  RECURRENCES,
  REMINDER_HOURS,
  REMINDER_KINDS,
} from "@/lib/reminders";

// centavos inteiros, como nas movimentações do cofrinho
const amount = z.coerce
  .number()
  .max(1_000_000_000)
  .transform((value) => Math.round(value * 100) / 100)
  .refine((value) => value >= 0.01, "amountPositive" as const);

export const DaySchema = z
  .string()
  .min(1, "required")
  .regex(/^20\d{2}-\d{2}-\d{2}$/)
  .refine((value) => {
    const date = new Date(`${value}T00:00:00Z`);
    return !isNaN(date.getTime()) && date.toISOString().startsWith(value);
  });

export const ReminderSchema = z.object({
  kind: z.enum(REMINDER_KINDS),
  title: z.string().trim().min(1, "required").max(60),
  amount,
  dueDate: DaySchema,
  recurrence: z.enum(RECURRENCES).nullable(),
  daysBefore: z
    .number()
    .refine((value) => DAYS_BEFORE.some((days) => days === value)),
  hour: z.number().refine((value) => REMINDER_HOURS.includes(value)),
  /** Com o código do país; sem ele, vale o do Brasil. */
  phone: z
    .string()
    .trim()
    .max(30)
    .refine((value) => {
      if (!value) return true;
      const phone = parsePhone(value, "BR");
      return phone !== null && isPossiblePhoneNumber(phone);
    }, "phone" as const),
  /** Por onde quem deve pode receber. */
  channels: z.array(z.enum(DEBTOR_CHANNELS)).min(1, "channels"),
  /** Nome da categoria; vazio fica sem categoria. */
  category: z.string().trim().max(60),
});
export type ReminderInput = z.infer<typeof ReminderSchema>;

export const UpdateReminderSchema = ReminderSchema.extend({
  id: z.string().uuid(),
});
export type UpdateReminderInput = z.infer<typeof UpdateReminderSchema>;

export const PayReminderSchema = z.object({
  id: z.string().uuid(),
  amount,
  date: DaySchema,
  accountId: z.string().uuid().nullable(),
  /** O que estava na tela, para um toque repetido não pagar o mês seguinte. */
  seen: z.object({ dueDate: DaySchema, paidAmount: z.number() }),
});
export type PayReminderInput = z.infer<typeof PayReminderSchema>;
