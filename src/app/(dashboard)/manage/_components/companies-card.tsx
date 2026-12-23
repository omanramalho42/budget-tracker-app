'use client'

import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Store, TrashIcon } from 'lucide-react'
import { toast } from 'sonner'

import {
  AddCompany,
  ListCompanies,
  RemoveCompany,
} from '../../_actions/companies'

import SkeletonWrapper from '@/components/skeleton-wrapper'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { describeStatus, formatCnpj } from '@/lib/cnpj'

export default function CompaniesCard() {
  const queryClient = useQueryClient()
  const [cnpj, setCnpj] = useState('')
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
      toast.success(`${result.name} cadastrada`)
      setCnpj('')
      await refresh()
    },
    onError: () => toast.error('Não foi possível cadastrar a empresa'),
  })
  const remove = useMutation({
    mutationFn: (cnpj: string) => RemoveCompany(cnpj),
    onSuccess: async () => {
      toast.success('Empresa removida do catálogo')
      await refresh()
    },
    onError: () => toast.error('Não foi possível remover a empresa'),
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
              Empresas
              <div className="text-sm font-normal text-muted-foreground">
                Lojas do seu catálogo, usadas para comparar os preços que você
                já pagou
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
              {add.isPending ? 'Buscando…' : 'Cadastrar pelo CNPJ'}
            </Button>
          </form>

          {query.isError && (
            <p role="alert">Não foi possível carregar as empresas.</p>
          )}
          {query.data && companies.length === 0 && (
            <p className="text-muted-foreground">
              Nenhuma empresa ainda. Cadastre pelo CNPJ ou aceite a sugestão que
              chega no WhatsApp depois de confirmar um gasto.
            </p>
          )}
          {companies.map((company) => (
            <div
              key={company.cnpj}
              className="flex items-center justify-between gap-3 border-t pt-3"
            >
              <div className="min-w-0">
                <p className="font-medium">{company.name}</p>
                <p className="text-xs text-muted-foreground">
                  {[
                    formatCnpj(company.cnpj),
                    company.activity,
                    [company.city, company.state].filter(Boolean).join(' - '),
                    describeStatus(company.status)?.label,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              </div>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Remover ${company.name}`}
                disabled={remove.isPending}
                onClick={() => remove.mutate(company.cnpj)}
              >
                <TrashIcon className="h-4 w-4" />
              </Button>
            </div>
          ))}
        </CardContent>
      </Card>
    </SkeletonWrapper>
  )
}
