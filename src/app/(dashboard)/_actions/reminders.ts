"use server";

import { redirect } from "next/navigation";

import { currentUser } from "@clerk/nextjs/server";
import type { Prisma } from "@prisma/client";
import { z } from "zod";

import { appUrl } from "@/lib/app-url";
import { smsSender } from "@/lib/budget-delivery";
import { debtorSender } from "@/lib/debtor-whatsapp";
import { parsePhone } from "@/lib/lead-gifts";
import { isMailConfigured } from "@/lib/nodemailer";
import { clearClaim, payReminder, typeOf } from "@/lib/pay-reminder";
import { prisma } from "@/lib/prisma";
import {
  debtorCallsOpen,
  reminderAccess,
  remindersAllowed,
} from "@/lib/reminder-access";
import { ReminderError } from "@/lib/reminder-error";
import { firstHistoryMonth, type ReceivedMonth } from "@/lib/reminder-history";
import {
  DEBTOR_CHANNELS,
  formatDay,
  inviteChannel,
  inviteStatus,
  MAX_RECEIVABLES,
  parseDay,
  remainingAmount,
  type Recurrence,
  type ReminderKind,
} from "@/lib/reminders";
import {
  DaySchema,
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

/** Quem usa "A pagar" e "Me devem". Sem o plano, só resta fechar o que existe. */
async function getAllowedUserId() {
  const userId = await getUserId();
  if (!(await remindersAllowed(userId))) throw new ReminderError("plan");
  return userId;
}

/** Se a pessoa pode usar os lembretes e os canais que já estão no ar. */
export async function GetReminderAccess() {
  const access = await reminderAccess(await getUserId());
  return {
    allowed: access !== null,
    channels: {
      whatsapp: Boolean(debtorSender()),
      email: isMailConfigured,
      sms: Boolean(smsSender()),
      call: debtorCallsOpen(access),
    },
  };
}
export type ReminderAccess = Awaited<ReturnType<typeof GetReminderAccess>>;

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
          whatsapp: true,
          sms: true,
          call: true,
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
    dueDay: reminder.dueDay,
    daysBefore: reminder.daysBefore,
    hour: reminder.hour,
    phone: reminder.phone,
    category: reminder.category,
    paused: reminder.pausedAt !== null,
    channels: DEBTOR_CHANNELS.filter((channel) =>
      reminder.channels.includes(channel),
    ),
    // o endereço de quem aceitou não é mostrado a quem convidou
    invite: reminder.invite && inviteStatus(reminder.invite),
    inviteChannel: reminder.invite && inviteChannel(reminder.invite),
    /** Quem deve avisou que pagou e falta confirmar. */
    paidClaimed: Boolean(reminder.invite?.paidClaimedAt),
  }));
}
export type ReminderItem = Awaited<ReturnType<typeof GetReminders>>[number];

/** O que entrou por lembretes, por moeda e mês, desde o começo do gráfico. */
export async function GetReceived(today: string): Promise<ReceivedMonth[]> {
  const userId = await getUserId();
  const from = firstHistoryMonth(DaySchema.parse(today));
  const transactions = await prisma.transaction.findMany({
    where: {
      userId,
      isActive: true,
      type: "income",
      sourceApp: "reminder",
      date: { gte: from },
    },
    select: { amount: true, date: true, sourceRefId: true },
  });
  if (!transactions.length) return [];
  // a moeda é a do lembrete; se ele foi excluído, vale a da conta
  const [settings, reminders] = await Promise.all([
    prisma.userSettings.findUnique({
      where: { userId },
      select: { currency: true },
    }),
    prisma.reminder.findMany({
      where: { userId },
      select: { id: true, currency: true },
    }),
  ]);
  const currencies = new Map(
    reminders.map(({ id, currency }) => [id, currency]),
  );
  return transactions.map(({ amount, date, sourceRefId }) => ({
    currency:
      currencies.get(sourceRefId ?? "") ?? (settings?.currency || "BRL"),
    month: formatDay(date).slice(0, 7),
    amount,
  }));
}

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
    // nas contas a pagar não há outra pessoa para avisar
    ...(input.kind === "receivable" && { channels: input.channels }),
    categoryId: category?.id ?? null,
  };
}

const dueOn = (day: string) => {
  const dueDate = parseDay(day);
  return { dueDate, dueDay: dueDate.getUTCDate(), notifiedStage: null };
};

const newReminder = async (
  userId: string,
  input: ReminderInput,
  currency: string,
) => ({
  ...(await toData(userId, input)),
  ...dueOn(input.dueDate),
  userId,
  currency,
});

/** Trava a pessoa: dois pedidos ao mesmo tempo não passam do limite. */
async function checkLimit(tx: Prisma.TransactionClient, userId: string) {
  await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${userId} FOR UPDATE`;
  const active = await tx.reminder.count({
    where: { userId, kind: "receivable", settledAt: null, pausedAt: null },
  });
  if (active >= MAX_RECEIVABLES) throw new ReminderError("limit");
}

export async function CreateReminder(form: ReminderInput) {
  const input = ReminderSchema.parse(form);
  const userId = await getAllowedUserId();
  const settings = await prisma.userSettings.findUnique({
    where: { userId },
    select: { currency: true },
  });
  const data = await newReminder(userId, input, settings?.currency || "BRL");
  await prisma.$transaction(async (tx) => {
    if (input.kind === "receivable") await checkLimit(tx, userId);
    await tx.reminder.create({ data });
  });
}

/** Cadastra o que o Monny preparou no chat. Um toque repetido não duplica. */
export async function SaveReminderDraft(id: string) {
  const draftId = z.string().uuid().parse(id);
  const userId = await getAllowedUserId();
  const draft = await prisma.reminderDraft.findFirst({
    where: { id: draftId, message: { conversation: { userId } } },
  });
  if (!draft) throw new Error("Draft not found");
  const input = ReminderSchema.parse(draft.data);
  const data = await newReminder(userId, input, draft.currency);
  await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "ReminderDraft" WHERE "id" = ${draftId} FOR UPDATE`;
    const current = await tx.reminderDraft.findUnique({
      where: { id: draftId },
      select: { reminderId: true },
    });
    if (!current || current.reminderId) return;
    if (input.kind === "receivable") await checkLimit(tx, userId);
    const { id: reminderId } = await tx.reminder.create({
      data,
      select: { id: true },
    });
    await tx.reminderDraft.update({
      where: { id: draftId },
      data: { reminderId },
    });
  });
}

export async function UpdateReminder(form: UpdateReminderInput) {
  const { id, ...input } = UpdateReminderSchema.parse(form);
  const userId = await getAllowedUserId();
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

/** Pausado não envia nada nem conta no limite. Pausar vale mesmo sem o plano. */
export async function PauseReminder(id: string, paused: boolean) {
  const reminderId = z.string().uuid().parse(id);
  const userId = await (paused ? getUserId() : getAllowedUserId());
  const where = { id: reminderId, userId, settledAt: null };
  if (z.boolean().parse(paused)) {
    await prisma.reminder.updateMany({
      where: { ...where, pausedAt: null },
      data: { pausedAt: new Date() },
    });
    return;
  }
  await prisma.$transaction(async (tx) => {
    const reminder = await tx.reminder.findFirst({
      where: { ...where, pausedAt: { not: null } },
      select: { kind: true },
    });
    if (!reminder) return;
    if (reminder.kind === "receivable") await checkLimit(tx, userId);
    await tx.reminder.updateMany({ where, data: { pausedAt: null } });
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
  const userId = await getAllowedUserId();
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

/** O valor ainda não chegou: o lembrete continua em aberto. */
export async function RejectPaidClaim(id: string) {
  const userId = await getUserId();
  await clearClaim({ id: z.string().uuid().parse(id), userId });
}

/** Lança o gasto ou a entrada e fecha o lembrete ou passa para o próximo. */
export async function PayReminder(form: PayReminderInput) {
  const input = PayReminderSchema.parse(form);
  await payReminder(await getUserId(), input);
}
