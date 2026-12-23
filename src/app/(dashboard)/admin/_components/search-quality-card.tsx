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
import { formatCnpj } from '@/lib/cnpj'

import { percent, useFormats } from './format'

type Recent = AdminOverview['recent'][number]

const kinds = {
  company: 'company' as const,
  prices: 'receiptComparison' as const,
  search: 'productSearch' as const,
  basket: 'shoppingList' as const,
}

const outcomes = {
  found: 'found' as const,
  not_found: 'notFound' as const,
  unavailable: 'failed' as const,
}

function Result({ row }: { row: Recent }) {
  const t = useTranslations('SearchQualityCard')
  if (row.kind === 'company') {
    if (!row.suggestedCategory) return <>{t('noSuggestedCategory')}</>
    const choice =
      row.accepted === null
        ? t('noExpenseRecordedYet')
        : row.accepted
          ? t('accepted')
          : t('changedToAnother')
    return (
      <>
        {t('suggestedChoice', { suggestedCategory: row.suggestedCategory, choice })}
      </>
    )
  }
  return (
    <>
      <p>
        {t('matchedProducts', { matched: row.matched, asked: row.asked })}
      </p>
      {row.pairs.length > 0 && (
        <details>
          <summary className="cursor-pointer text-muted-foreground">
            {t('matchedProducts2')}
          </summary>
          <ul className="mt-1 space-y-1">
            {row.pairs.map((pair, index) => (
              <li key={index}>
                {pair.asked}: {pair.matched ?? t('noEquivalent')}
              </li>
            ))}
          </ul>
        </details>
      )}
    </>
  )
}

export function SearchQualityCard({ data }: { data: AdminOverview }) {
  const t = useTranslations('SearchQualityCard')
  const { formatDateTime, integer } = useFormats()
  const { companies, prices, recent } = data
  const metrics = [
    {
      label: t('companiesFoundByCnpj'),
      value: percent(companies.found, companies.total),
      detail: t('lookupTotals', { total: integer.format(companies.total), unavailable: integer.format(companies.unavailable) }),
    },
    {
      label: t('suggestedCategoriesAccepted'),
      value: percent(
        companies.accepted,
        companies.accepted + companies.rejected,
      ),
      detail: t('acceptedSuggestions', { accepted: integer.format(companies.accepted + companies.rejected) }),
    },
    {
      label: t('productsFoundInPriceSearches'),
      value: percent(prices.matched, prices.asked),
      detail: t('searchTotals', { total: integer.format(prices.total), unavailable: integer.format(prices.unavailable) }),
    },
  ]
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('lookupQuality')}</CardTitle>
        <p className="text-sm text-muted-foreground">
          {t('whetherCompanyAndPriceSearchesBring')}
        </p>
      </CardHeader>
      <CardContent className="space-y-6">
        <dl className="grid gap-4 sm:grid-cols-3">
          {metrics.map((metric) => (
            <div key={metric.label}>
              <dt className="text-sm text-muted-foreground">{metric.label}</dt>
              <dd className="text-2xl font-semibold">{metric.value}</dd>
              <dd className="text-xs text-muted-foreground">{metric.detail}</dd>
            </div>
          ))}
        </dl>
        {recent.length > 0 && (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('when')}</TableHead>
                <TableHead>{t('lookup')}</TableHead>
                <TableHead>{t('cnpj')}</TableHead>
                <TableHead>{t('result')}</TableHead>
                <TableHead>{t('answer')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {recent.map((row) => (
                <TableRow key={row.id} className="align-top">
                  <TableCell className="whitespace-nowrap tabular-nums">
                    {formatDateTime(row.createdAt)}
                  </TableCell>
                  <TableCell>
                    {row.kind in kinds
                      ? t(kinds[row.kind as keyof typeof kinds])
                      : row.kind}
                  </TableCell>
                  <TableCell className="whitespace-nowrap tabular-nums">
                    {row.cnpj ? formatCnpj(row.cnpj) : '—'}
                  </TableCell>
                  <TableCell>
                    {row.outcome in outcomes
                      ? t(outcomes[row.outcome as keyof typeof outcomes])
                      : row.outcome}
                  </TableCell>
                  <TableCell>
                    <Result row={row} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  )
}
