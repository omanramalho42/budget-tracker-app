'use client'

import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ChartLine, Store, TrashIcon } from 'lucide-react'
import { toast } from 'sonner'

import {
  AddCompany,
  ListCompanies,
  RemoveCompany,
} from '../../_actions/companies'

import { CompanyDialog } from './company-dialog'

import SkeletonWrapper from '@/components/skeleton-wrapper'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { describeStatus, formatCnpj } from '@/lib/cnpj'

export default function CompaniesCard() {
  const t = useTranslations('CompaniesCard')
  const tStatus = useTranslations('CompanyStatus')
  const queryClient = useQueryClient()
  const [cnpj, setCnpj] = useState('')
  const [opened, setOpened] = useState<string | null>(null)
  const query = useQuery({
    queryKey: ['companies'],
    queryFn: () => ListCompanies(),
  })
  const { enabled = true, companies = [] } = query.data ?? {}
  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: ['companies'] })

  const add = useMutation({
    mutationFn: () => AddCompany(cnpj),
    onSuccess: async (result) => {
      if (!result.ok) {
        toast.error(result.message)
        return
      }
      toast.success(t('companyAdded', { name: result.name }))
      setCnpj('')
      await refresh()
    },
    onError: () => toast.error(t('couldntAddTheCompany')),
  })
  const remove = useMutation({
    mutationFn: (cnpj: string) => RemoveCompany(cnpj),
    onSuccess: async () => {
      toast.success(t('companyRemovedFromTheCatalog'))
      await refresh()
    },
    onError: () => toast.error(t('couldntRemoveTheCompany')),
  })

  // servidor sem o serviço de empresas: não há o que mostrar
  if (!enabled) return null

  return (
    <SkeletonWrapper isLoading={query.isLoading} fullWidth={false}>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Store className="h-12 w-12 shrink-0 rounded-lg bg-sky-400/10 p-2 text-sky-500" />
            <div>
              {t('companies')}
              <div className="text-sm font-normal text-muted-foreground">
                {t('storesInYourCatalogUsedTo')}
              </div>
            </div>
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4 text-sm">
          <form
            className="flex flex-col gap-2 sm:flex-row"
            onSubmit={(event) => {
              event.preventDefault()
              if (cnpj.trim() && !add.isPending) add.mutate()
            }}
          >
            <Input
              aria-label="CNPJ da empresa"
              placeholder="00.000.000/0000-00"
              value={cnpj}
              maxLength={18}
              onChange={(event) => setCnpj(event.target.value)}
              className="sm:max-w-64"
            />
            <Button type="submit" disabled={!cnpj.trim() || add.isPending}>
              {add.isPending ? t('searching') : t('addByCnpj')}
            </Button>
          </form>

          {query.isError && (
            <p role="alert">{t('couldntLoadTheCompanies')}</p>
          )}
          {query.data && companies.length === 0 && (
            <p className="text-muted-foreground">
              {t('noCompaniesYetAddOneBy')}
            </p>
          )}
          {companies.map((company) => (
            <div
              key={company.cnpj}
              className="flex items-center justify-between gap-3 border-t pt-3"
            >
              <button
                type="button"
                onClick={() => setOpened(company.cnpj)}
                className="min-w-0 flex-1 rounded-lg py-1 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"
              >
                <p className="font-medium">{company.name}</p>
                <p className="text-xs text-muted-foreground">
                  {[
                    formatCnpj(company.cnpj),
                    company.activity,
                    [company.city, company.state].filter(Boolean).join(' - '),
                    describeStatus(company.status, tStatus)?.label,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
                <span className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-medium text-primary">
                  <ChartLine aria-hidden className="size-3.5" />
                  {t('seePrices')}
                </span>
              </button>
              <Button
                variant="ghost"
                size="icon"
                aria-label={t('removeCompany', { name: company.name })}
                disabled={remove.isPending}
                onClick={() => remove.mutate(company.cnpj)}
              >
                <TrashIcon className="h-4 w-4" />
              </Button>
            </div>
          ))}
          {companies
            .filter((company) => company.cnpj === opened)
            .map((company) => (
              <CompanyDialog
                key={company.cnpj}
                company={company}
                onClose={() => setOpened(null)}
              />
            ))}
        </CardContent>
      </Card>
    </SkeletonWrapper>
  )
}
