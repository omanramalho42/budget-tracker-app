'use client'

import { useState } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Download } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import type { DiagnosisLeads } from '@/lib/diagnosis-leads'
import { AdminLeadsSchema, type AdminLeadStatus } from '@/schema/admin'

import { getJson, useFormats } from './format'

const statuses = AdminLeadsSchema.shape.status.removeDefault().options

/** Quem deixou o email no diagnóstico da página pública. */
export function LeadsCard() {
  const t = useTranslations('LeadsCard')
  const d = useTranslations('Diagnosis')
  const { formatDateTime, integer } = useFormats()
  const [status, setStatus] = useState<AdminLeadStatus>('all')
  const [page, setPage] = useState(1)
  const { data, isError, isFetching } = useQuery({
    queryKey: ['admin', 'leads', status, page],
    queryFn: () =>
      getJson<DiagnosisLeads>(
        `/api/admin/leads?${new URLSearchParams({ status, page: String(page) })}`,
      ),
    placeholderData: keepPreviousData,
  })

  return (
    <Card id="leads" className="scroll-mt-24">
      <CardHeader className="gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <CardTitle>{t('title')}</CardTitle>
          <p className="text-sm text-muted-foreground">
            {data
              ? t('summary', {
                  total: data.counts.all,
                  subscribers: integer.format(data.counts.subscriber),
                })
              : t('description')}
          </p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Select
            value={status}
            onValueChange={(value) => {
              setStatus(value as AdminLeadStatus)
              setPage(1)
            }}
          >
            <SelectTrigger className="sm:w-52" aria-label={t('filter')}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {statuses.map((value) => (
                <SelectItem key={value} value={value}>
                  {t(`status_${value}`)}
                  {data && ` (${integer.format(data.counts[value])})`}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button asChild variant="outline">
            <a href={`/api/admin/leads/csv?status=${status}`} download>
              <Download aria-hidden className="mr-2 size-4" />
              {t('export')}
            </a>
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {isError && (
          <p role="alert" className="text-sm text-destructive">
            {t('failed')}
          </p>
        )}
        <Table aria-busy={isFetching}>
          <TableHeader>
            <TableRow>
              <TableHead>{t('email')}</TableHead>
              <TableHead className="text-right">{t('score')}</TableHead>
              <TableHead>{t('profile')}</TableHead>
              <TableHead>{t('goal')}</TableHead>
              <TableHead>{t('status')}</TableHead>
              <TableHead className="text-right">{t('date')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data?.leads.map((lead) => (
              <TableRow key={lead.id}>
                <TableCell>
                  <p className="font-medium">{lead.email}</p>
                  {lead.left && (
                    <p className="text-xs text-muted-foreground">{t('left')}</p>
                  )}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {lead.score}
                </TableCell>
                <TableCell>{d(`profile_${lead.profile}`)}</TableCell>
                <TableCell>{d(`goal_${lead.goal}`)}</TableCell>
                <TableCell>{t(`status_${lead.status}`)}</TableCell>
                <TableCell className="whitespace-nowrap text-right tabular-nums">
                  {formatDateTime(lead.createdAt)}
                </TableCell>
              </TableRow>
            ))}
            {!data?.leads.length && !isError && (
              <TableRow>
                <TableCell
                  colSpan={6}
                  className="text-center text-muted-foreground"
                >
                  {t(data ? 'empty' : 'loading')}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
          <p className="text-muted-foreground">{t('exportHint')}</p>
          {data && (data.pages > 1 || page > 1) && (
            <div className="flex items-center gap-3">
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
        </div>
      </CardContent>
    </Card>
  )
}
