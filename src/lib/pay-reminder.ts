import "server-only";

import { notifyBudgetAfterExpense } from "@/lib/budget-after-write";
import { prisma } from "@/lib/prisma";
import { formatDay, parseDay, settle } from "@/lib/reminders";
import { uncategorized } from "@/lib/uncategorized";
import { updateTransactionHistory } from "@/lib/update-transaction-history";
import type { PayReminderInput } from "@/schema/reminder";

export const typeOf = (kind: string) =>
  kind === "receivable" ? ("income" as const) : ("expanse" as const);

/** Esquece o aviso de que pagou; a pessoa pode avisar de novo. */
export const clearClaim = (
  reminder: { id: string; userId?: string },
  client: Pick<typeof prisma, "reminderInvite"> = prisma,
) =>
  client.reminderInvite.updateMany({
    where: { reminder },
    data: { paidClaimedAt: null },
  });

/** Lança o gasto ou a entrada e fecha o lembrete ou passa para o próximo. */
export async function payReminder(userId: string, input: PayReminderInput) {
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
