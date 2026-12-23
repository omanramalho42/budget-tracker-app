'use client'

import { useTranslations } from 'next-intl'
import { useEffect, useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Search } from 'lucide-react'
import { useForm } from 'react-hook-form'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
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
import type { AdminUsers } from '@/lib/admin-metrics'
import {
  AdminSearchSchema,
  adminUserSorts,
  type AdminSearchType,
} from '@/schema/admin'

import { getJson, useFormats } from './format'

const sortLabels = {
  ai: 'mostAiUsage' as const,
  transactions: 'mostTransactions' as const,
  recent: 'recentActivity' as const,
} satisfies Record<(typeof adminUserSorts)[number], string>

export function UsersCard({ period }: { period: number }) {
  const t = useTranslations('UsersCard')
  const { compact, formatDate, formatUsd, integer } = useFormats()
  const [q, setQ] = useState('')
  const [sort, setSort] = useState<string>('ai')
  const [page, setPage] = useState(1)
  useEffect(() => setPage(1), [period])

  const form = useForm<AdminSearchType>({
    resolver: zodResolver(AdminSearchSchema),
    defaultValues: { q: '' },
  })
  const { data, isError, isFetching } = useQuery({
    queryKey: ['admin', 'users', period, q, sort, page],
    queryFn: () =>
      getJson<AdminUsers>(
        `/api/admin/users?${new URLSearchParams({
          period: String(period),
          q,
          sort,
          page: String(page),
        })}`,
      ),
    placeholderData: keepPreviousData,
  })

  return (
    <Card>
      <CardHeader className="gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <CardTitle>{t('users')}</CardTitle>
          <p className="text-sm text-muted-foreground">
            {t('usageInPeriod', { period })}
          </p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Form {...form}>
            <form
              className="flex gap-2"
              onSubmit={form.handleSubmit((values) => {
                setQ(values.q)
                setPage(1)
              })}
            >
              <FormField
                control={form.control}
                name="q"
                render={({ field }) => (
                  <FormItem className="flex-1">
                    <FormControl>
                      <Input
                        type="search"
                        placeholder={t('nameOrEmail')}
                        aria-label={t('searchUsers')}
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <Button
                type="submit"
                variant="outline"
                size="icon"
                aria-label={t('search')}
              >
                <Search className="h-4 w-4" />
              </Button>
            </form>
          </Form>
          <Select
            value={sort}
            onValueChange={(value) => {
              setSort(value)
              setPage(1)
            }}
          >
            <SelectTrigger className="sm:w-48" aria-label={t('sortBy')}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {adminUserSorts.map((value) => (
                <SelectItem key={value} value={value}>
                  {t(sortLabels[value])}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {isError && (
          <p role="alert" className="text-sm text-destructive">
            {t('couldntLoadTheUsers')}
          </p>
        )}
        <Table aria-busy={isFetching}>
          <TableHeader>
            <TableRow>
              <TableHead>{t('user')}</TableHead>
              <TableHead className="text-right">{t('aiCalls')}</TableHead>
              <TableHead className="text-right">{t('tokens')}</TableHead>
              <TableHead className="text-right">{t('cost')}</TableHead>
              <TableHead className="text-right">{t('transactions')}</TableHead>
              <TableHead className="text-right">{t('totalSinceTheStart')}</TableHead>
              <TableHead className="text-right">{t('lastActivity')}</TableHead>
              <TableHead className="text-right">{t('joined')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data?.users.map((user) => (
              <TableRow key={user.id}>
                <TableCell>
                  <p className="font-medium">{user.name || t('noName')}</p>
                  <p className="text-xs text-muted-foreground">{user.email}</p>
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {integer.format(user.aiUses)}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {compact.format(user.tokens)}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatUsd(user.costUsd)}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {integer.format(user.transactions)}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {integer.format(user.totalTransactions)}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatDate(user.lastActivity)}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatDate(user.createdAt)}
                </TableCell>
              </TableRow>
            ))}
            {!data?.users.length && !isError && (
              <TableRow>
                <TableCell
                  colSpan={8}
                  className="text-center text-muted-foreground"
                >
                  {data ? t('noUsersFound') : t('loading')}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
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
      </CardContent>
    </Card>
  )
}
