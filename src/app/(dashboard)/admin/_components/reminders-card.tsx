'use client'

import { useEffect, useState } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import type { AdminReminders } from '@/lib/admin-reminders'
import { cn } from '@/lib/utils'

import { getJson, useFormats } from './format'

const COUNTS = [
  'invites',
  'accepted',
  'declined',
  'messages',
  'delivered',
  'calls',
  'answered',
  'failed',
] as const
const CHANNELS = ['whatsapp', 'email', 'sms', 'call'] as const
const STATUSES = [
  'sending',
  'sent',
  'delivered',
  'read',
  'failed',
  'calling',
  'answered',
  'missed',
] as const
const REASONS = ['no_credits', 'no_ringing', 'email'] as const

export function RemindersCard({ period }: { period: number }) {
  const t = useTranslations('RemindersCard')
  const { formatDateTime, integer } = useFormats()
  const [page, setPage] = useState(1)
  useEffect(() => setPage(1), [period])
  const { data, isError, isFetching } = useQuery({
    queryKey: ['admin', 'reminders', period, page],
    queryFn: () =>
      getJson<AdminReminders>(
        `/api/admin/reminders?period=${period}&page=${page}`,
      ),
    placeholderData: keepPreviousData,
  })
  const channel = (value: string) => {
    const known = CHANNELS.find((item) => item === value)
    return known ? t(known) : value
  }
  const status = (value: string) => {
    const known = STATUSES.find((item) => item === value)
    return known ? t(`statuses.${known}`) : value
  }
  const reason = (code: string) => {
    const known = REASONS.find((item) => item === code)
    return known ? t(`reasons.${known}`) : t('reasons.code', { code })
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('title')}</CardTitle>
        <p className="text-sm text-muted-foreground">
          {t('description', { period })}
        </p>
      </CardHeader>
      <CardContent className="space-y-6">
        {isError && (
          <p role="alert" className="text-sm text-destructive">
            {t('error')}
          </p>
        )}
        {!isError && !data?.users.length && (
          <p className="text-sm text-muted-foreground">
            {data ? t('empty') : t('loading')}
          </p>
        )}
        {data && data.users.length > 0 && (
          <div className="space-y-4">
            <Table aria-busy={isFetching}>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('user')}</TableHead>
                  {COUNTS.map((key) => (
                    <TableHead key={key} className="text-right">
                      {t(key)}
                    </TableHead>
                  ))}
                  <TableHead className="text-right">
                    {t('lastActivity')}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.users.map((user) => (
                  <TableRow key={user.id}>
                    <TableCell>
                      <p className="font-medium">{user.name || t('noName')}</p>
                      <p className="text-xs text-muted-foreground">
                        {user.email}
                      </p>
                    </TableCell>
                    {COUNTS.map((key) => (
                      <TableCell
                        key={key}
                        className={cn(
                          'text-right tabular-nums',
                          key === 'failed' &&
                            user.failed > 0 &&
                            'font-medium text-destructive',
                        )}
                      >
                        {integer.format(user[key])}
                      </TableCell>
                    ))}
                    <TableCell className="whitespace-nowrap text-right tabular-nums">
                      {formatDateTime(user.lastActivity)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <p className="text-xs text-muted-foreground">
              {t('deliveredHint')}
            </p>
          </div>
        )}
        {data && data.pages > 1 && (
          <div className="flex items-center justify-end gap-3 text-sm">
            <span className="text-muted-foreground">
              {t('pageOf', { page, pages: data.pages })}
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage(page - 1)}
            >
              {t('previous')}
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= data.pages}
              onClick={() => setPage(page + 1)}
            >
              {t('next')}
            </Button>
          </div>
        )}
        {data && data.latest.length > 0 && (
          <div>
            <h3 className="mb-2 text-sm font-medium">{t('latest')}</h3>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('when')}</TableHead>
                  <TableHead>{t('user')}</TableHead>
                  <TableHead>{t('type')}</TableHead>
                  <TableHead>{t('status')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.latest.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="whitespace-nowrap tabular-nums">
                      {formatDateTime(row.createdAt)}
                    </TableCell>
                    <TableCell>{row.email}</TableCell>
                    <TableCell>{channel(row.channel)}</TableCell>
                    <TableCell>
                      <span
                        className={cn(
                          row.status === 'failed' &&
                            'font-medium text-destructive',
                        )}
                      >
                        {status(row.status)}
                      </span>
                      {row.error && (
                        <p className="text-xs text-muted-foreground">
                          {reason(row.error)}
                        </p>
                      )}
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
