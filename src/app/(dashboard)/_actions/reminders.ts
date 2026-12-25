"use server";

import { redirect } from "next/navigation";

import { currentUser } from "@clerk/nextjs/server";
import { z } from "zod";

import { appUrl } from "@/lib/app-url";
import { notifyBudgetAfterExpense } from "@/lib/budget-after-write";
import { parsePhone } from "@/lib/lead-gifts";
import { prisma } from "@/lib/prisma";
import {
  formatDay,
  inviteStatus,
  parseDay,
  remainingAmount,
  settle,
  type Recurrence,
  type ReminderKind,
} from "@/lib/reminders";
import { uncategorized } from "@/lib/uncategorized";
import { updateTransactionHistory } from "@/lib/update-transaction-history";
import {
  PayReminderSchema,
  ReminderSchema,
  UpdateReminderSchema,
  type PayReminderInput,
  type ReminderInput,
  type UpdateReminderInput,
} from "@/schema/reminder";

async function getUserId() {
  const user = await currentUser();
  if (!user) redirect("/sign-in");
  const userDb = await prisma.user.findUnique({
    where: { clerkUserId: user.id },
    select: { id: true },
  });
  if (!userDb) throw new Error("User not found");
  return userDb.id;
}

const typeOf = (kind: string) =>
  kind === "receivable" ? ("income" as const) : ("expanse" as const);

/** Os abertos, do vencimento mais próximo ao mais distante. */
export async function GetReminders() {
  const userId = await getUserId();
  const reminders = await prisma.reminder.findMany({
    where: { userId, settledAt: null },
    orderBy: [{ dueDate: "asc" }, { createdAt: "asc" }],
    include: {
      category: { select: { name: true, icon: true } },
      invite: {
        select: {
          email: true,
          acceptedAt: true,
          declinedAt: true,
          paidClaimedAt: true,
        },
      },
    },
  });
  return reminders.map((reminder) => ({
    id: reminder.id,
    kind: reminder.kind as ReminderKind,
    title: reminder.title,
    amount: reminder.amount,
    paidAmount: reminder.paidAmount,
    remaining: remainingAmount(reminder),
    currency: reminder.currency,
    dueDate: formatDay(reminder.dueDate),
    recurrence: reminder.recurrence as Recurrence | null,
    daysBefore: reminder.daysBefore,
    hour: reminder.hour,
    phone: reminder.phone,
    category: reminder.category,
    // o endereço de quem aceitou não é mostrado a quem convidou
    invite: reminder.invite && inviteStatus(reminder.invite),
    /** Quem deve avisou que pagou e falta confirmar. */
    paidClaimed: Boolean(reminder.invite?.paidClaimedAt),
  }));
}
export type ReminderItem = Awaited<ReturnType<typeof GetReminders>>[number];

async function toData(userId: string, input: ReminderInput) {
  const category = input.category
    ? await prisma.category.findUnique({
        where: {
          name_userId_type: {
            userId,
            name: input.category,
            type: typeOf(input.kind),
          },
        },
        select: { id: true },
      })
    : null;
  return {
    kind: input.kind,
    title: input.title,
    amount: input.amount,
    recurrence: input.recurrence,
    daysBefore: input.daysBefore,
    hour: input.hour,
    phone: input.kind === "receivable" ? parsePhone(input.phone, "BR") : null,
    categoryId: category?.id ?? null,
  };
}

const dueOn = (day: string) => {
  const dueDate = parseDay(day);
  return { dueDate, dueDay: dueDate.getUTCDate(), notifiedStage: null };
};

export async function CreateReminder(form: ReminderInput) {
  const input = ReminderSchema.parse(form);
  const userId = await getUserId();
  const settings = await prisma.userSettings.findUnique({
    where: { userId },
    select: { currency: true },
  });
  await prisma.reminder.create({
    data: {
      ...(await toData(userId, input)),
      ...dueOn(input.dueDate),
      userId,
      currency: settings?.currency || "BRL",
    },
  });
}

export async function UpdateReminder(form: UpdateReminderInput) {
  const { id, ...input } = UpdateReminderSchema.parse(form);
  const userId = await getUserId();
  const data = await toData(userId, input);
  await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "Reminder" WHERE "id" = ${id} FOR UPDATE`;
    const current = await tx.reminder.findFirst({
      where: { id, userId, settledAt: null },
    });
    if (!current || current.kind !== input.kind)
      throw new Error("Reminder not found");
    // o total não pode ficar abaixo do que já foi recebido
    if (!remainingAmount({ ...current, amount: input.amount }))
      throw new Error("Amount already received");
    await tx.reminder.update({
      where: { id },
      data: {
        ...data,
        // sem mudar a data, o dia 31 e os avisos já dados continuam valendo
        ...(input.dueDate !== formatDay(current.dueDate) &&
          dueOn(input.dueDate)),
      },
    });
  });
}

export async function DeleteReminder(id: string) {
  const userId = await getUserId();
  await prisma.reminder.deleteMany({
    where: { id: z.string().uuid().parse(id), userId },
  });
}

/** Link do convite, criado na primeira vez, para mandar a quem deve. */
export async function GetInviteLink(id: string) {
  const userId = await getUserId();
  const reminder = await prisma.reminder.findFirst({
    where: {
      id: z.string().uuid().parse(id),
      userId,
      kind: "receivable",
      settledAt: null,
    },
    select: { id: true },
  });
  if (!reminder) throw new Error("Reminder not found");
  const { token } = await prisma.reminderInvite.upsert({
    where: { reminderId: reminder.id },
    create: { reminderId: reminder.id },
    update: {},
    select: { token: true },
  });
  return appUrl(`/lembrete/${token}`);
}

/** Esquece o aviso de que pagou; a pessoa pode avisar de novo. */
const clearClaim = (
  reminder: { id: string; userId?: string },
  client: Pick<typeof prisma, "reminderInvite"> = prisma,
) =>
  client.reminderInvite.updateMany({
    where: { reminder },
    data: { paidClaimedAt: null },
  });

/** O valor ainda não chegou: o lembrete continua em aberto. */
export async function RejectPaidClaim(id: string) {
  const userId = await getUserId();
  await clearClaim({ id: z.string().uuid().parse(id), userId });
}

/** Lança o gasto ou a entrada e fecha o lembrete ou passa para o próximo. */
export async function PayReminder(form: PayReminderInput) {
  const input = PayReminderSchema.parse(form);
  const userId = await getUserId();
  if (
    input.accountId &&
    !(await prisma.bankAccount.findFirst({
      where: { id: input.accountId, userId },
      select: { id: true },
    }))
  )
    throw new Error("Account not found");

  const type = await prisma.$transaction(async (tx) => {
    // a linha fica travada: dois toques seguidos não lançam duas vezes
    await tx.$queryRaw`SELECT "id" FROM "Reminder" WHERE "id" = ${input.id} FOR UPDATE`;
    const reminder = await tx.reminder.findFirst({
      where: { id: input.id, userId, settledAt: null },
      include: { category: true },
    });
    if (
      !reminder ||
      formatDay(reminder.dueDate) !== input.seen.dueDate ||
      reminder.paidAmount !== input.seen.paidAmount
    )
      throw new Error("Reminder changed");

    const type = typeOf(reminder.kind);
    const category =
      reminder.category ?? (await uncategorized(userId, type, tx));
    const transaction = await tx.transaction.create({
      data: {
        userId,
        type,
        amount: input.amount,
        date: parseDay(input.date),
        description: reminder.title,
        categoryId: category.id,
        categoryIcon: category.icon,
        accountId: input.accountId,
        sourceApp: "reminder",
        sourceRefId: reminder.id,
      },
    });
    await updateTransactionHistory(tx, userId, [transaction], 1);
    const paid = settle(reminder, input.amount, new Date());
    await tx.reminder.update({ where: { id: reminder.id }, data: paid });
    // quitado: o email de quem devia não precisa mais ficar guardado
    if ("settledAt" in paid)
      await tx.reminderInvite.deleteMany({
        where: { reminderId: reminder.id },
      });
    else await clearClaim({ id: reminder.id }, tx);
    return type;
  });
  if (type === "expanse") await notifyBudgetAfterExpense(userId);
}
