"use client";

import { useLocale, useTranslations } from "next-intl";
import { useQuery } from "@tanstack/react-query";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";

import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  type ChartConfig,
} from "@/components/ui/chart";
import { receivableHistory } from "@/lib/reminder-history";
import {
  formatMoney,
  localToday,
  parseDay,
  remindersKey,
} from "@/lib/reminders";

import { GetReceived, type ReminderItem } from "../_actions/reminders";

/** Quanto já entrou e quanto falta, no total e por mês. */
export function ReceivableChart({ items }: { items: ReminderItem[] }) {
  const t = useTranslations("Reminders.chart");
  const locale = useLocale();
  const today = localToday();
  const { data } = useQuery({
    // some junto com a lista quando um recebimento é registrado
    queryKey: [...remindersKey, "received", today.slice(0, 7)],
    queryFn: () => GetReceived(today),
  });
  if (!data) return null;
  const config = {
    received: {
      label: t("received"),
      theme: { light: "#257de0", dark: "#338ced" },
    },
    open: { label: t("open"), theme: { light: "#f47230", dark: "#e76624" } },
  } satisfies ChartConfig;
  const monthLabel = (month: string, style: "short" | "long") =>
    new Intl.DateTimeFormat(locale, {
      month: style,
      ...(style === "long" && { year: "numeric" }),
      timeZone: "UTC",
    }).format(parseDay(`${month}-01`));
  return receivableHistory(items, data, today).map(
    ({ currency, open, received, months }) => {
      const money = (value: number) => formatMoney(value, currency);
      const compact = new Intl.NumberFormat(locale, { notation: "compact" });
      return (
        <section
          key={currency}
          aria-label={t("title")}
          className="space-y-4 rounded-lg border p-4"
        >
          <dl className="grid grid-cols-2 gap-4">
            <div>
              <dt className="text-sm text-muted-foreground">{t("open")}</dt>
              <dd className="text-xl font-semibold sm:text-2xl">
                {money(open)}
              </dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">
                {t("receivedSince", {
                  month: monthLabel(months[0].month, "long"),
                })}
              </dt>
              <dd className="text-xl font-semibold sm:text-2xl">
                {money(received)}
              </dd>
            </div>
          </dl>
          <ChartContainer
            config={config}
            className="aspect-auto h-52 w-full min-w-0"
          >
            <BarChart data={months} accessibilityLayer>
              <CartesianGrid vertical={false} />
              <XAxis
                dataKey="month"
                tickFormatter={(month) => monthLabel(month, "short")}
                tickLine={false}
                axisLine={false}
              />
              <YAxis
                tickFormatter={(value) => compact.format(value)}
                tickLine={false}
                axisLine={false}
                width={44}
              />
              <ChartTooltip
                content={({ active, payload }) => {
                  const point = payload?.[0]?.payload as
                    | (typeof months)[number]
                    | undefined;
                  return active && point ? (
                    <div className="space-y-1 rounded-lg border bg-background px-3 py-2 text-xs shadow-xl">
                      <p className="font-medium">
                        {monthLabel(point.month, "long")}
                      </p>
                      {(["received", "open"] as const).map((key) => (
                        <p key={key} className="flex items-center gap-2">
                          <span
                            aria-hidden
                            className="h-2.5 w-2.5 rounded-[2px]"
                            style={{ background: `var(--color-${key})` }}
                          />
                          <span className="text-muted-foreground">
                            {t(key)}
                          </span>
                          <span className="ml-auto pl-3 font-medium tabular-nums">
                            {money(point[key])}
                          </span>
                        </p>
                      ))}
                    </div>
                  ) : null;
                }}
              />
              <ChartLegend content={<ChartLegendContent />} />
              {/* a borda da cor do cartão separa as partes empilhadas */}
              <Bar
                dataKey="received"
                stackId="total"
                fill="var(--color-received)"
                stroke="hsl(var(--card))"
                strokeWidth={2}
                maxBarSize={28}
                radius={4}
              />
              <Bar
                dataKey="open"
                stackId="total"
                fill="var(--color-open)"
                stroke="hsl(var(--card))"
                strokeWidth={2}
                maxBarSize={28}
                radius={4}
              />
            </BarChart>
          </ChartContainer>
        </section>
      );
    },
  );
}
