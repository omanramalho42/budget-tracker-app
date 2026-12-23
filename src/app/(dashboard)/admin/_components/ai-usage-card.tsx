'use client'

import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts'

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/chart'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import type { AdminOverview } from '@/lib/admin-metrics'

import { compact, formatUsd, integer } from './format'

const chartConfig = {
  uses: { label: 'Chamadas', theme: { light: '#2a78d6', dark: '#3987e5' } },
} satisfies ChartConfig

const dayLabel = (day: string) => day.split('-').reverse().slice(0, 2).join('/')

export function AiUsageCard({ ai }: { ai: AdminOverview['ai'] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Consumo de IA</CardTitle>
        <p className="text-sm text-muted-foreground">Chamadas por dia</p>
      </CardHeader>
      <CardContent className="grid gap-6 lg:grid-cols-2">
        {ai.uses === 0 ? (
          <p className="text-sm text-muted-foreground lg:col-span-2">
            Nenhuma chamada à IA registrada neste período.
          </p>
        ) : (
          <>
            <ChartContainer
              config={chartConfig}
              className="aspect-auto h-64 w-full min-w-0"
            >
              <BarChart data={ai.daily} accessibilityLayer>
                <CartesianGrid vertical={false} />
                <XAxis
                  dataKey="day"
                  tickFormatter={dayLabel}
                  tickLine={false}
                  axisLine={false}
                  minTickGap={24}
                />
                <YAxis
                  allowDecimals={false}
                  tickLine={false}
                  axisLine={false}
                  width={32}
                />
                <ChartTooltip
                  content={
                    <ChartTooltipContent
                      labelFormatter={(day) => dayLabel(String(day))}
                    />
                  }
                />
                <Bar
                  dataKey="uses"
                  fill="var(--color-uses)"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={24}
                />
              </BarChart>
            </ChartContainer>
            <div className="min-w-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Recurso</TableHead>
                    <TableHead className="text-right">Chamadas</TableHead>
                    <TableHead className="text-right">Tokens</TableHead>
                    <TableHead className="text-right">Custo</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {ai.features.map((feature) => (
                    <TableRow key={feature.name}>
                      <TableCell>{feature.name}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {integer.format(feature.uses)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {compact.format(feature.tokens)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatUsd(feature.costUsd)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              {ai.unpriced > 0 && (
                <p className="mt-3 text-xs text-muted-foreground">
                  Chamadas sem custo conhecido, fora da soma:{' '}
                  {integer.format(ai.unpriced)}
                </p>
              )}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  )
}
