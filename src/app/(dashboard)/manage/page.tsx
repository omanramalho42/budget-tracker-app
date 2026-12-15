'use client'

import React from 'react'

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'

import { CurrencyComboBox } from '@/components/currency-combo-box'

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'

import { Button } from '@/components/ui/button'

import SkeletonWrapper from '@/components/skeleton-wrapper'

import CreateCategoryDialog from '../_components/create-category-dialog'

import { TransactionType } from '@/lib/types'

import {
  Landmark,
  PlusSquare,
  Star,
  TrashIcon,
  TrendingDown,
  TrendingUp,
} from 'lucide-react'
import { Separator } from '@/components/ui/separator'
import { cn } from '@/lib/utils'
import { translate } from '../_components/create-transaction-dialog'
import { Category } from '@prisma/client'
import DeleteCategoryDialog from '../_components/delete-category-dialog'
import CreateAccountDialog from '../_components/create-account-dialog'
import DeleteAccountDialog from '../_components/delete-account-dialog'
import { useAccounts } from '../_components/account-picker'
import { SetDefaultBankAccount } from '../_actions/accounts'
import { BankAccountTypeLabel } from '@/schema/account'
import { GetFormatterForCurrency } from '@/lib/helpers'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'

function page() {
  return (
    <>
      <div className="border-b bg-card">
        <div className="mx-4 flex flex-col gap-2 py-6 sm:mx-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-2xl font-bold sm:text-3xl">Gerenciar</p>
            <p className="text-sm text-muted-foreground sm:text-base">
              Gerencie as configurações, contas e categorias
            </p>
          </div>
        </div>
      </div>

      <div className="mx-4 flex flex-col gap-4 p-4 sm:mx-8">
        <Card>
          <CardHeader>
            <CardTitle>Moeda</CardTitle>
            <CardDescription>
              Escolhe a sua moeda padrão para transações
            </CardDescription>
          </CardHeader>
          <CardContent>
            <CurrencyComboBox />
          </CardContent>
        </Card>
        <AccountList />
        <CategoryList type="income" />
        <CategoryList type="expanse" />
      </div>
    </>
  )
}

export default page

function CategoryList({ type }: { type: TransactionType }) {
  const categoriesQuery = useQuery({
    queryKey: ['categories', type],
    queryFn: () =>
      fetch(`/api/categories?type=${type}`).then((res) => res.json()),
  })

  const dataAvaliable = categoriesQuery.data && categoriesQuery.data.length > 0

  return (
    <SkeletonWrapper isLoading={categoriesQuery.isFetching} fullWidth={false}>
      <Card>
        <CardHeader>
          <CardTitle className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              {type === 'expanse' ? (
                <TrendingDown className="h-12 w-12 items-center rounded-lg bg-rose-400/10 p-2 text-rose-500" />
              ) : (
                <TrendingUp className="h-12 w-12 items-center rounded-lg bg-emerald-400/10 p-2 text-emerald-500" />
              )}
              <div>
                {type === 'expanse' ? 'Retiradas' : 'Depósitos'}
                <div className="text-sm text-muted-foreground">
                  Ordenado pelo nome
                </div>
              </div>
            </div>

            <CreateCategoryDialog
              type={type}
              onSuccessCallback={() => categoriesQuery.refetch()}
              trigger={
                <Button className="w-full gap-2 text-sm sm:w-auto">
                  <PlusSquare className="h-4 w-4" />
                  Criar categoria
                </Button>
              }
            />
          </CardTitle>
        </CardHeader>
        <Separator />
        {!dataAvaliable && (
          <div className="flex h-40 w-full flex-col items-center justify-center">
            <p>
              Sem categorias de
              <span
                className={cn(
                  'm-1',
                  type === 'income' ? 'text-emerald-500' : 'text-rose-500',
                )}
              >
                {translate[type]}
              </span>
              ainda
            </p>

            <p className="text-sm text-muted-foreground">
              Crie uma para começar
            </p>
          </div>
        )}
        {dataAvaliable && (
          <div className="grid grid-cols-1 gap-3 p-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {categoriesQuery.data.map((category: Category) => (
              <CategoryCard category={category} key={category.name} />
            ))}
          </div>
        )}
      </Card>
    </SkeletonWrapper>
  )
}

function AccountList() {
  const accountsQuery = useAccounts()
  const accounts = Array.isArray(accountsQuery.data) ? accountsQuery.data : []
  const queryClient = useQueryClient()

  const settingsQuery = useQuery({
    queryKey: ['userSettings'],
    queryFn: () => fetch('/api/user-settings').then((res) => res.json()),
  })
  // cada conta é mostrada na própria moeda
  const userCurrency = settingsQuery.data?.currency || 'BRL'

  const setDefault = useMutation({
    mutationFn: (values: { id: string }) => SetDefaultBankAccount(values),
    onSuccess: async () => {
      toast.success('Conta padrão atualizada')
      await queryClient.invalidateQueries({ queryKey: ['accounts'] })
    },
    onError: () => toast.error('Aconteceu algo de errado'),
  })

  return (
    <SkeletonWrapper isLoading={accountsQuery.isFetching} fullWidth={false}>
      <Card>
        <CardHeader>
          <CardTitle className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <Landmark className="h-12 w-12 items-center rounded-lg bg-violet-400/10 p-2 text-violet-500" />
              <div>
                Contas
                <div className="text-sm text-muted-foreground">
                  Bancos, cartões e carteiras com saldos separados
                </div>
              </div>
            </div>

            <CreateAccountDialog />
          </CardTitle>
        </CardHeader>
        <Separator />
        {accounts.length === 0 && (
          <div className="flex h-40 w-full flex-col items-center justify-center">
            <p>Nenhuma conta cadastrada ainda</p>
            <p className="text-sm text-muted-foreground">
              Crie uma (ex.: Bradesco, Santander) para separar seus saldos
            </p>
          </div>
        )}
        {accounts.length > 0 && (
          <div className="grid grid-cols-1 gap-3 p-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {accounts.map((account) => {
              const formatter = GetFormatterForCurrency(account.currency)
              return (
                <div
                  key={account.id}
                  className="flex border-separate flex-col justify-between rounded-md border border-l-4 shadow-md shadow-black/[0.1] dark:shadow-white/[0.1]"
                  style={{ borderLeftColor: account.color }}
                >
                  <div className="flex flex-col gap-1 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-medium">
                        {account.name}
                      </span>
                      <div className="flex items-center gap-1">
                        {account.currency !== userCurrency && (
                          <Badge variant="outline">{account.currency}</Badge>
                        )}
                        {account.isDefault && (
                          <Badge variant="secondary">Padrão</Badge>
                        )}
                      </div>
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {[account.institution, BankAccountTypeLabel[account.type]]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                    <span
                      className={cn(
                        'text-xl font-semibold',
                        account.balance < 0 && 'text-rose-500',
                      )}
                    >
                      {formatter.format(account.balance)}
                    </span>
                    {account.creditLimit !== null &&
                      account.availableCredit !== null && (
                        <div className="space-y-1 pt-1">
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                            <div
                              className="h-full rounded-full bg-emerald-500"
                              style={{
                                width: `${account.creditLimit > 0 ? Math.min(100, (account.availableCredit / account.creditLimit) * 100) : 0}%`,
                              }}
                            />
                          </div>
                          <span className="text-xs text-muted-foreground">
                            Crédito disponível{' '}
                            {formatter.format(account.availableCredit)} de{' '}
                            {formatter.format(account.creditLimit)}
                          </span>
                        </div>
                      )}
                  </div>
                  <div className="flex">
                    {!account.isDefault && (
                      <Button
                        variant={'secondary'}
                        className="flex flex-1 items-center gap-2 rounded-none rounded-bl-md text-muted-foreground"
                        disabled={setDefault.isPending}
                        onClick={() => setDefault.mutate({ id: account.id })}
                      >
                        <Star className="h-4 w-4" />
                        Tornar padrão
                      </Button>
                    )}
                    <DeleteAccountDialog
                      account={account}
                      trigger={
                        <Button
                          className={cn(
                            'flex flex-1 items-center gap-2 rounded-none rounded-br-md text-muted-foreground hover:bg-rose-500/20',
                            account.isDefault && 'rounded-bl-md',
                          )}
                          variant={'secondary'}
                        >
                          <TrashIcon className="h-4 w-4" />
                          Remover
                        </Button>
                      }
                    />
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </Card>
    </SkeletonWrapper>
  )
}

function CategoryCard({ category }: { category: Category }) {
  return (
    <div className="flex border-separate flex-col justify-between rounded-md border shadow-md shadow-black/[0.1] dark:shadow-white/[0.1]">
      <div className="flex flex-col items-center gap-2 p-4">
        <span className="text-4xl">{category.icon}</span>
        <span className="text-sm font-medium">{category.name}</span>
      </div>
      <DeleteCategoryDialog
        category={category}
        trigger={
          <Button
            className="flex w-full border-separate items-center gap-2 rounded-t-none text-muted-foreground hover:bg-rose-500/20"
            variant={'secondary'}
          >
            <TrashIcon className="h-4 w-4" />
            Remover
          </Button>
        }
      />
    </div>
  )
}
