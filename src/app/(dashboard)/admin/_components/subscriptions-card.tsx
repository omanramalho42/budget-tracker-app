'use client'

import { useTranslations } from 'next-intl'

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import type { AdminOverview } from '@/lib/admin-metrics'

import { useFormats } from './format'

type Subscriptions = AdminOverview['subscriptions']

export function SubscriptionsCard({
  subscriptions: { plans, canceled, duplicates },
}: {
  subscriptions: Subscriptions
}) {
  const t = useTranslations('SubscriptionsCard')
  const { formatBrl, formatDate, integer } = useFormats()
  type Total = Exclude<keyof Subscriptions['plans'][number], 'plan' | 'label'>
  const total = (key: Total) => plans.reduce((sum, row) => sum + row[key], 0)
  const stats = [
    {
      label: t('active'),
      value: integer.format(total('active')),
      detail: t('ending', { count: total('ending') }),
    },
    {
      label: t('monthlyRevenue'),
      value: formatBrl(total('monthlyCents')),
      detail: t('monthlyRevenueDetail'),
    },
    {
      label: t('canceled'),
      value: integer.format(total('canceled')),
      detail: t('startedInPeriod', { count: total('started') }),
    },
    {
      label: t('refunded'),
      value: formatBrl(total('refundedCents')),
      detail: t('refunds', { count: total('refunds') }),
    },
  ]
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('title')}</CardTitle>
        <p className="text-sm text-muted-foreground">{t('description')}</p>
      </CardHeader>
      <CardContent className="space-y-6">
        {plans.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t('empty')}</p>
        ) : (
          <>
            <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              {stats.map(({ label, value, detail }) => (
                <div key={label} className="min-w-0">
                  <dt className="text-sm text-muted-foreground">{label}</dt>
                  <dd className="text-2xl font-semibold">{value}</dd>
                  <dd className="text-xs text-muted-foreground">{detail}</dd>
                </div>
              ))}
            </dl>
            {duplicates.pending > 0 && (
              <p
                role="alert"
                className="rounded-xl bg-rose-500/10 p-4 text-sm text-rose-700 dark:text-rose-300"
              >
                {t('duplicatesPending', { count: duplicates.pending })}
              </p>
            )}
            {duplicates.settled > 0 && (
              <p className="text-sm text-muted-foreground">
                {t('duplicatesSettled', { count: duplicates.settled })}
              </p>
            )}
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('plan')}</TableHead>
                  <TableHead className="text-right">{t('active')}</TableHead>
                  <TableHead className="text-right">
                    {t('monthlyRevenue')}
                  </TableHead>
                  <TableHead className="text-right">{t('started')}</TableHead>
                  <TableHead className="text-right">{t('canceled')}</TableHead>
                  <TableHead className="text-right">{t('refunded')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {plans.map((row) => (
                  <TableRow key={row.plan}>
                    <TableCell>{row.label}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {integer.format(row.active)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatBrl(row.monthlyCents)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {integer.format(row.started)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {integer.format(row.canceled)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatBrl(row.refundedCents)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </>
        )}
        {canceled.length > 0 && (
          <div>
            <h3 className="mb-2 text-sm font-medium">{t('latest')}</h3>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('user')}</TableHead>
                  <TableHead>{t('plan')}</TableHead>
                  <TableHead className="text-right">{t('startedOn')}</TableHead>
                  <TableHead className="text-right">
                    {t('canceledOn')}
                  </TableHead>
                  <TableHead className="text-right">
                    {t('accessUntil')}
                  </TableHead>
                  <TableHead className="text-right">{t('refunded')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {canceled.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell>{row.email}</TableCell>
                    <TableCell>
                      {row.plan}
                      {row.duplicate && ` (${t('duplicate')})`}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatDate(row.startedAt)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatDate(row.canceledAt)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatDate(row.endsAt)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {row.refundedCents ? formatBrl(row.refundedCents) : '—'}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
