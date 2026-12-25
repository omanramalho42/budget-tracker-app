"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";

import { Calendar } from "@/components/ui/calendar";
import { dueDaysIn } from "@/lib/reminder-history";
import {
  formatDay,
  formatHour,
  formatMoney,
  localToday,
  parseDay,
} from "@/lib/reminders";
import { cn } from "@/lib/utils";

import type { ReminderItem } from "../_actions/reminders";

type Mark = { item: ReminderItem; kind: "due" | "notice" };

/** O calendário usa datas do aparelho; os lembretes, dias em AAAA-MM-DD. */
const toDay = (date: Date) =>
  formatDay(
    new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate())),
  );
const toLocal = (day: string) => {
  const date = parseDay(day);
  return new Date(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
};

const nextMonth = (month: string) => {
  const date = parseDay(`${month}-01`);
  return formatDay(
    new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1)),
  ).slice(0, 7);
};

function marksOf(items: ReminderItem[], month: string) {
  const marks = new Map<string, Mark[]>();
  const add = (day: string, mark: Mark) =>
    marks.set(day, [...(marks.get(day) ?? []), mark]);
  for (const item of items)
    // o aviso de uma conta do mês seguinte pode cair neste
    for (const due of [month, nextMonth(month)].flatMap((value) =>
      dueDaysIn(value, item, item.dueDay),
    )) {
      if (due.startsWith(month)) add(due, { item, kind: "due" });
      const notice = formatDay(
        new Date(parseDay(due).getTime() - item.daysBefore * 86_400_000),
      );
      if (item.daysBefore && notice.startsWith(month))
        add(notice, { item, kind: "notice" });
    }
  return marks;
}

/** Dias em que as contas vencem e em que o primeiro aviso chega. */
export function BillCalendar({ items }: { items: ReminderItem[] }) {
  const t = useTranslations("Reminders.calendar");
  const locale = useLocale();
  const [month, setMonth] = useState(() => localToday().slice(0, 7));
  const [selected, setSelected] = useState(localToday);
  const marks = marksOf(items, month);
  const daysWith = (kind: Mark["kind"]) =>
    Array.from(marks)
      .filter(([, list]) => list.some((mark) => mark.kind === kind))
      .map(([day]) => toLocal(day));
  const chosen = marks.get(selected) ?? [];
  const dot = "h-2 w-2 shrink-0 rounded-full";
  const dots = {
    due: cn(dot, "bg-amber-500"),
    notice: cn(dot, "border-2 border-sky-600 dark:border-sky-400"),
  };
  return (
    <section
      aria-label={t("title")}
      className="flex flex-col gap-4 rounded-lg border p-4 sm:flex-row"
    >
      <div className="mx-auto shrink-0 sm:mx-0">
        <Calendar
          mode="single"
          required
          className="p-0"
          showOutsideDays={false}
          // sem largura, os dias vazios do começo do mês somem da linha
          classNames={{ cell: "w-8 p-0 text-center text-sm" }}
          month={toLocal(`${month}-01`)}
          onMonthChange={(date) => setMonth(toDay(date).slice(0, 7))}
          selected={toLocal(selected)}
          onSelect={(date) => date && setSelected(toDay(date))}
          modifiers={{ due: daysWith("due"), notice: daysWith("notice") }}
          components={{
            DayContent: ({ date, activeModifiers }) => (
              <span className="relative flex h-full w-full items-center justify-center">
                {date.getDate()}
                <span className="absolute bottom-0 flex gap-0.5">
                  {(["due", "notice"] as const).map(
                    (kind) =>
                      activeModifiers[kind] && (
                        <span key={kind} className={dots[kind]}>
                          <span className="sr-only">{t(kind)}</span>
                        </span>
                      ),
                  )}
                </span>
              </span>
            ),
          }}
        />
        <p className="mt-3 flex gap-4 text-xs text-muted-foreground">
          {(["due", "notice"] as const).map((kind) => (
            <span key={kind} className="inline-flex items-center gap-1.5">
              <span aria-hidden className={dots[kind]} /> {t(kind)}
            </span>
          ))}
        </p>
      </div>
      <div className="min-w-0 flex-1 space-y-2" aria-live="polite">
        <p className="text-sm font-medium">
          {new Intl.DateTimeFormat(locale, {
            dateStyle: "full",
            timeZone: "UTC",
          }).format(parseDay(selected))}
        </p>
        {chosen.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("empty")}</p>
        ) : (
          <ul className="space-y-2">
            {chosen.map(({ item, kind }) => (
              <li
                key={`${item.id}-${kind}`}
                className="flex items-center gap-2 text-sm"
              >
                <span aria-hidden className={dots[kind]} />
                <span className="min-w-0 flex-1 break-words">
                  {item.title}
                  <span className="block text-xs text-muted-foreground">
                    {kind === "due"
                      ? t("due")
                      : t("noticeAt", { time: formatHour(item.hour) })}
                  </span>
                </span>
                <span className="tabular-nums">
                  {formatMoney(item.remaining, item.currency)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
