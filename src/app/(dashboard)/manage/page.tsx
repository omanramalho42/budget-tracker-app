'use client'

import { useTranslations } from 'next-intl'
import React from 'react'
import Link from 'next/link'

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'

import { CurrencyComboBox } from '@/components/currency-combo-box'
import { RegionPicker } from '@/components/region-picker'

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
  CreditCard as CreditCardIcon,
  Pencil,
  PlusSquare,
  Star,
  TrashIcon,
  TrendingDown,
  TrendingUp,
} from 'lucide-react'
import { Separator } from '@/components/ui/separator'
import { useCategoryName } from '@/hooks/use-category-name'
import { cn } from '@/lib/utils'
import { Category } from '@prisma/client'
import DeleteCategoryDialog from '../_components/delete-category-dialog'
import AccountDialog from '../_components/account-dialog'
import { CreditCardVisual } from '@/components/credit-card-visual'
import CardStyleDialog from '../_components/card-style-dialog'
import DeleteAccountDialog from '../_components/delete-account-dialog'
import { useAccounts } from '../_components/account-picker'
import { SetDefaultBankAccount } from '../_actions/accounts'
import { GetFormatterForCurrency } from '@/lib/helpers'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import WhatsAppLinkCard from './_components/whatsapp-link-card'
import CompaniesCard from './_components/companies-card'

function ManagePage() {
  const t = useTranslations('ManagePage')
  return (
    <main data-tour="page" className="min-w-0">
      <div className="border-b border-border/60 bg-card/30">
        <div className="mx-auto flex w-full max-w-screen-2xl flex-col gap-4 px-4 py-6 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
          <div>
            <h1 className="text-2xl font-bold sm:text-3xl">{t('manage')}</h1>
            <p className="text-sm text-muted-foreground sm:text-base">
              {t('manageYourSettingsCardsAndCategories')}
            </p>
          </div>
          <nav
            aria-label={t('manage')}
            className="flex flex-wrap gap-1 rounded-xl border bg-card/80 p-1 text-sm"
          >
            <a
              className="rounded-lg px-3 py-2 text-orange-400 hover:bg-accent"
              href="#manage-general"
            >
              {t('generalIntegrations')}
            </a>
            <a
              className="rounded-lg px-3 py-2 hover:bg-accent"
              href="#manage-cards"
            >
              {t('cards')}
            </a>
            <a
              className="rounded-lg px-3 py-2 hover:bg-accent"
              href="#manage-categories"
            >
              {t('categoriesBudgets')}
            </a>
            <a
              className="rounded-lg px-3 py-2 hover:bg-accent"
              href="#manage-companies"
            >
              {t('companies')}
            </a>
          </nav>
        </div>
      </div>

      <div className="mx-auto grid w-full max-w-screen-2xl grid-cols-1 items-start gap-5 px-4 py-7 sm:px-6 lg:px-8 xl:grid-cols-2">
        <section
          id="manage-general"
          aria-label={t('generalIntegrations')}
          className="grid min-w-0 scroll-mt-28 gap-5"
        >
          <div className="grid gap-5 md:grid-cols-2">
            <Card
              data-tour="manage-region"
              className="rounded-2xl border-border/70 bg-card/80"
            >
              <CardHeader>
                <CardTitle>{t('countryTitle')}</CardTitle>
                <CardDescription>{t('countryDescription')}</CardDescription>
              </CardHeader>
              <CardContent>
                <RegionPicker />
              </CardContent>
            </Card>
            <Card
              data-tour="manage-currency"
              className="rounded-2xl border-border/70 bg-card/80"
            >
              <CardHeader>
                <CardTitle>{t('currency')}</CardTitle>
                <CardDescription>
                  {t('chooseYourDefaultCurrencyForTransactions')}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <CurrencyComboBox />
              </CardContent>
            </Card>
          </div>
          <WhatsAppLinkCard />
        </section>
        <section
          id="manage-companies"
          aria-label={t('companies')}
          className="min-w-0 scroll-mt-28"
        >
          <CompaniesCard />
        </section>
        <section
          id="manage-cards"
          data-tour="manage-cards"
          aria-label={t('cards')}
          className="min-w-0 scroll-mt-28"
        >
          <CardList />
        </section>
        <section
          id="manage-categories"
          aria-label={t('categoriesBudgets')}
          className="grid min-w-0 scroll-mt-28 gap-5"
        >
          <div data-tour="manage-categories">
            <CategoryList type="income" />
          </div>
          <CategoryList type="expanse" />
        </section>
        <Card className="rounded-2xl border-border/70 bg-card/80">
          <CardHeader>
            <CardTitle>{t('budgetsByCategory')}</CardTitle>
            <CardDescription>
              {t('setMonthlyLimitsAndThePercentage')}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild variant="outline">
              <Link href="/assistente#meus-assistentes">
                {t('manageBudgets')}
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    </main>
  )
}

export default ManagePage

function CategoryList({ type }: { type: TransactionType }) {
  const t = useTranslations('ManagePage')
  const tType = useTranslations('TransactionType')
  const categoriesQuery = useQuery({
    queryKey: ['categories', type],
    queryFn: () =>
      fetch(`/api/categories?type=${type}`).then((res) => res.json()),
  })

  const dataAvaliable = categoriesQuery.data && categoriesQuery.data.length > 0

  return (
    <SkeletonWrapper isLoading={categoriesQuery.isFetching} fullWidth={false}>
      <Card className="rounded-2xl border-border/70 bg-card/80">
        <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle>
            <div className="flex items-center gap-2">
              {type === 'expanse' ? (
                <TrendingDown className="h-12 w-12 items-center rounded-lg bg-rose-400/10 p-2 text-rose-500" />
              ) : (
                <TrendingUp className="h-12 w-12 items-center rounded-lg bg-emerald-400/10 p-2 text-emerald-500" />
              )}
              <div>
                {type === 'expanse' ? t('withdrawals') : t('deposits')}
                <div className="text-sm text-muted-foreground">
                  {t('sortedByName')}
                </div>
              </div>
            </div>
          </CardTitle>
          <CreateCategoryDialog
            type={type}
            onSuccessCallback={() => categoriesQuery.refetch()}
            trigger={
              <Button className="w-full gap-2 bg-orange-500 text-sm text-white hover:bg-orange-600 sm:w-auto">
                <PlusSquare className="h-4 w-4" />
                {t('createCategory')}
              </Button>
            }
          />
        </CardHeader>
        <Separator />
        {!dataAvaliable && (
          <div className="flex h-40 w-full flex-col items-center justify-center">
            <p>
              {t('noCategoriesFor')}
              <span
                className={cn(
                  'm-1',
                  type === 'income' ? 'text-emerald-500' : 'text-rose-500',
                )}
              >
                {tType(type)}
              </span>
              {t('yet')}
            </p>

            <p className="text-sm text-muted-foreground">
              {t('createOneToGetStarted')}
            </p>
          </div>
        )}
        {dataAvaliable && (
          <div className="grid grid-cols-1 gap-3 p-2 sm:grid-cols-2 2xl:grid-cols-3">
            {categoriesQuery.data.map((category: Category) => (
              <CategoryCard category={category} key={category.name} />
            ))}
          </div>
        )}
      </Card>
    </SkeletonWrapper>
  )
}

function CardList() {
  const t = useTranslations('ManagePage')
  const accountsQuery = useAccounts()
  const cards = Array.isArray(accountsQuery.data) ? accountsQuery.data : []
  const queryClient = useQueryClient()

  const setDefault = useMutation({
    mutationFn: (values: { id: string }) => SetDefaultBankAccount(values),
    onSuccess: async () => {
      toast.success(t('defaultCardUpdated'))
      await queryClient.invalidateQueries({ queryKey: ['accounts'] })
    },
    onError: () => toast.error(t('somethingWentWrong')),
  })

  return (
    // skeleton só no primeiro carregamento: um refetch em segundo plano não
    // pode desmontar o diálogo de edição aberto
    <SkeletonWrapper
      isLoading={accountsQuery.isFetching && !accountsQuery.data}
      fullWidth={false}
    >
      <Card>
        <CardHeader>
          <CardTitle className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <CreditCardIcon className="h-12 w-12 items-center rounded-lg bg-orange-400/10 p-2 text-orange-500" />
              <div>
                {t('cards')}
                <div className="text-sm text-muted-foreground">
                  {t('limitClosingDayAndDueDay')}
                </div>
              </div>
            </div>

            <AccountDialog />
          </CardTitle>
        </CardHeader>
        <Separator />
        {cards.length === 0 && (
          <div className="flex h-40 w-full flex-col items-center justify-center text-center">
            <p>{t('youHaventAddedAnyCardsYet')}</p>
            <p className="text-sm text-muted-foreground">
              {t('addOneToTrackTheLimit')}
            </p>
          </div>
        )}
        {cards.length > 0 && (
          <div className="grid grid-cols-1 gap-6 p-4 sm:grid-cols-2 lg:grid-cols-3">
            {cards.map((card) => {
              const formatter = GetFormatterForCurrency(card.currency)
              const hasLimit =
                card.creditLimit !== null && card.availableCredit !== null
              return (
                <div key={card.id} className="flex flex-col gap-2">
                  <CreditCardVisual
                    type={card.type}
                    name={card.name}
                    color={card.color}
                    cardStyle={card.cardStyle}
                    closingDay={card.closingDay}
                    dueDay={card.dueDay}
                    amountLabel={t(
                      !hasLimit
                        ? 'balance'
                        : card.availableCredit! < 0
                          ? 'overLimit'
                          : 'availableLimit',
                    )}
                    amount={formatter.format(
                      hasLimit ? card.availableCredit! : card.balance,
                    )}
                    secondaryLabel={hasLimit ? t('totalLimit') : undefined}
                    secondary={
                      hasLimit ? formatter.format(card.creditLimit!) : undefined
                    }
                    usage={
                      hasLimit && card.creditLimit! > 0
                        ? 1 - card.availableCredit! / card.creditLimit!
                        : null
                    }
                  />
                  <CardStyleDialog card={card} />
                  <div className="flex items-center gap-1">
                    {card.isDefault ? (
                      <Badge variant="secondary" className="mr-auto">
                        {t('default')}
                      </Badge>
                    ) : (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="mr-auto gap-1 text-muted-foreground"
                        disabled={setDefault.isPending}
                        onClick={() => setDefault.mutate({ id: card.id })}
                      >
                        <Star className="h-4 w-4" />
                        {t('makeDefault')}
                      </Button>
                    )}
                    <AccountDialog
                      card={card}
                      trigger={
                        <Button
                          variant="ghost"
                          size="sm"
                          className="gap-1 text-muted-foreground"
                        >
                          <Pencil className="h-4 w-4" />
                          {t('edit')}
                        </Button>
                      }
                    />
                    <DeleteAccountDialog
                      account={card}
                      trigger={
                        <Button
                          variant="ghost"
                          size="sm"
                          className="gap-1 text-muted-foreground hover:bg-rose-500/20 hover:text-rose-500"
                        >
                          <TrashIcon className="h-4 w-4" />
                          {t('remove')}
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
  const t = useTranslations('ManagePage')
  const categoryName = useCategoryName()
  return (
    <div className="flex border-separate flex-col justify-between rounded-xl border border-border/70 bg-card/70 shadow-sm">
      <div className="flex items-center gap-3 p-3">
        <span
          className="flex size-10 shrink-0 items-center justify-center rounded-lg text-xl"
          style={{
            backgroundColor: `${category.color}22`,
            color: category.color,
          }}
        >
          {category.icon}
        </span>
        <span className="text-sm font-medium">
          {categoryName(category.name)}
        </span>
      </div>
      <DeleteCategoryDialog
        category={category}
        trigger={
          <Button
            className="flex w-full border-separate items-center gap-2 rounded-t-none text-muted-foreground hover:bg-rose-500/20"
            variant={'secondary'}
          >
            <TrashIcon className="h-4 w-4" />
            {t('remove')}
          </Button>
        }
      />
    </div>
  )
}
