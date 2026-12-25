import { toLocale } from "@/i18n/config";
import { savedRegion } from "@/i18n/region";
import { inngest } from "@/lib/inngest/client";
import { reminderDetail, type NoticeData } from "@/lib/notices";
import { prisma } from "@/lib/prisma";
import { remindersAllowed } from "@/lib/reminder-access";
import {
  formatDay,
  hourIn,
  parseDay,
  pendingStage,
  remainingAmount,
  REMINDER_TIME_ZONE,
  todayIn,
} from "@/lib/reminders";

const PAGE = 50;

/**
 * De hora em hora, junta em um aviso só o que vence em breve, hoje ou venceu e
 * foi marcado para esta hora. O envio pelos canais que a pessoa ativou fica com `deliver-budget-push`.
 */
export const notifyReminders = inngest.createFunction(
  {
    id: "notify-reminders",
    triggers: { cron: `TZ=${REMINDER_TIME_ZONE} 0 7-21 * * *` },
    concurrency: { limit: 1 },
  },
  async ({ event, step }) => {
    const now = new Date(event.ts ?? Date.now());
    const day = todayIn(REMINDER_TIME_ZONE, now);
    const hour = hourIn(REMINDER_TIME_ZONE, now);
    let cursor: string | null = null;
    let page = 0;
    do {
      const after: string | null = cursor;
      cursor = await step.run(`reminders-page-${page++}`, () =>
        recordReminderNotices(day, hour, after),
      );
    } while (cursor);
  },
);

/** Avisa uma página de pessoas e devolve a última, se houver mais. */
export async function recordReminderNotices(
  day: string,
  hour: number,
  after: string | null,
) {
  const today = parseDay(day);
  // o maior prazo de aviso é de 7 dias
  const open = {
    settledAt: null,
    pausedAt: null,
    dueDate: { lte: new Date(today.getTime() + 7 * 86_400_000) },
  };
  const users = await prisma.user.findMany({
    where: {
      ...(after ? { id: { gt: after } } : {}),
      reminders: { some: open },
    },
    orderBy: { id: "asc" },
    take: PAGE,
    select: {
      id: true,
      settings: { select: { language: true, country: true } },
      reminders: { where: open, orderBy: { dueDate: "asc" } },
    },
  });
  for (const { id: userId, settings, reminders } of users) {
    const pending = reminders.flatMap((reminder) => {
      const stage = pendingStage(reminder, today, hour);
      return stage ? [{ reminder, stage }] : [];
    });
    if (!pending.length || !(await remindersAllowed(userId))) continue;
    const data: Extract<NoticeData, { type: "reminder" }> = {
      type: "reminder",
      items: pending.map(({ reminder, stage }) => ({
        kind: reminder.kind === "receivable" ? "receivable" : "payable",
        stage,
        title: reminder.title,
        amount: remainingAmount(reminder),
        currency: reminder.currency,
        dueDate: formatDay(reminder.dueDate),
      })),
    };
    const region = savedRegion(settings ?? { language: null, country: null });
    // o aviso e a marca de avisado são gravados juntos: repetir não duplica
    await prisma.$transaction([
      prisma.budgetNotification.createMany({
        skipDuplicates: true,
        data: {
          userId,
          dedupeKey: `reminders:${userId}:${day}:${hour}`,
          ...reminderDetail(data.items, region.language, toLocale(region)),
          data,
        },
      }),
      ...pending.map(({ reminder, stage }) =>
        prisma.reminder.updateMany({
          // se mudou enquanto isso, o aviso do novo vencimento ainda é devido
          where: { id: reminder.id, dueDate: reminder.dueDate },
          data: { notifiedStage: stage },
        }),
      ),
    ]);
  }
  return users.length === PAGE ? users[PAGE - 1].id : null;
}
