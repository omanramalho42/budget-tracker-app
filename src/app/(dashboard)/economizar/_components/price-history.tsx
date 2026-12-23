"use client";

import { CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts";

import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import type { PriceSearch } from "@/services/microservice/prices";

import { money } from "./format";

const config = {
  medianCents: {
    label: "Preço mediano",
    theme: { light: "#2a78d6", dark: "#3987e5" },
  },
};

// "2026-12" → "12/26"
const monthLabel = (month: string) => `${month.slice(5)}/${month.slice(2, 4)}`;

export default function PriceHistory({
  data,
  size,
}: {
  data: PriceSearch["history"];
  size?: string | null;
}) {
  const first = data[0];
  const last = data[data.length - 1];
  return (
    <figure className="space-y-2">
      <figcaption>
        <span className="font-medium">
          Preço mediano por mês{size ? ` (${size})` : ""}
        </span>
        <span className="block text-xs text-muted-foreground">
          De {money(first.medianCents)} em {monthLabel(first.month)} para{" "}
          {money(last.medianCents)} em {monthLabel(last.month)}
        </span>
      </figcaption>
      <ChartContainer config={config} className="aspect-auto h-40 w-full">
        <LineChart data={data} margin={{ top: 8, right: 12, left: 0 }}>
          <CartesianGrid vertical={false} />
          <XAxis
            dataKey="month"
            tickFormatter={monthLabel}
            tickLine={false}
            axisLine={false}
            minTickGap={24}
          />
          <YAxis
            width={72}
            domain={["auto", "auto"]}
            tickFormatter={money}
            tickLine={false}
            axisLine={false}
            tickCount={4}
          />
          <ChartTooltip
            content={
              <ChartTooltipContent
                hideIndicator
                labelFormatter={(label) => monthLabel(String(label))}
                formatter={(value) => money(Number(value))}
              />
            }
          />
          <Line
            dataKey="medianCents"
            stroke="var(--color-medianCents)"
            strokeWidth={2}
            dot={{ r: 4, fill: "var(--color-medianCents)", strokeWidth: 0 }}
            isAnimationActive={false}
          />
        </LineChart>
      </ChartContainer>
    </figure>
  );
}
