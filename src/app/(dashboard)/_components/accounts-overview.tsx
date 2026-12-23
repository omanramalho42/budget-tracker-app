'use client'

import React, { useEffect, useMemo } from 'react'

import { UserSettings } from '@prisma/client'

import SkeletonWrapper from '@/components/skeleton-wrapper'
import { Button } from '@/components/ui/button'

import { GetFormatterForCurrency } from '@/lib/helpers'
import { cn } from '@/lib/utils'
import { BankAccountTypeLabel } from '@/schema/account'

import { useAccounts } from './account-picker'
import CreditCardDialog from './credit-card-dialog'

import { Check, CreditCard, Landmark, Plus, Wallet } from 'lucide-react'

interface AccountsOverviewProps {
  userSettings: UserSettings
  selectedAccountId: string | null
  onSelect: (accountId: string | null) => void
}

// Faixa de contas do painel: mostra o saldo de cada conta e permite trocar
// a conta usada para filtrar a visão geral.
function AccountsOverview({
  userSettings,
  selectedAccountId,
  onSelect,
}: AccountsOverviewProps) {
  const accountsQuery = useAccounts()
  const accounts = Array.isArray(accountsQuery.data) ? accountsQuery.data : []

  const formatter = useMemo(
    () => GetFormatterForCurrency(userSettings.currency),
    [userSettings.currency],
  )

  const formatAccount = (currency: string, value: number) =>
    currency === userSettings.currency
      ? formatter.format(value)
      : GetFormatterForCurrency(currency).format(value)

  // a conta salva pode ter sido removida: volta para "todas"
  useEffect(() => {
    if (!accountsQuery.isSuccess || !selectedAccountId) return
    if (!accounts.some((account) => account.id === selectedAccountId)) {
      onSelect(null)
    }
  }, [accountsQuery.isSuccess, accountsQuery.data, selectedAccountId, onSelect]) // eslint-disable-line react-hooks/exhaustive-deps

  // o total soma só as contas na moeda principal do usuário: converter
  // câmbio entre moedas fica para depois
  const sameCurrency = accounts.filter(
    (account) => account.currency === userSettings.currency,
  )
  const otherCurrencies = accounts.length - sameCurrency.length
  const total = sameCurrency.reduce((acc, account) => acc + account.balance, 0)

  return (
    <SkeletonWrapper
      isLoading={accountsQuery.isFetching && !accountsQuery.data}
    >
      <div
        role="group"
        aria-label="Filtrar por cartão ou conta"
        className="grid w-full min-w-0 gap-2 min-[360px]:grid-cols-2 lg:grid-cols-4"
      >
        <AccountCard
          active={!selectedAccountId}
          onClick={() => onSelect(null)}
          color="#64748b"
          icon={<Wallet className="h-4 w-4" />}
          title="Todos os cartões"
          subtitle={
            otherCurrencies > 0
              ? `${sameCurrency.length} cartão(ões) em ${userSettings.currency} · ${otherCurrencies} em outra moeda`
              : `${accounts.length} cartão(ões)`
          }
          value={formatter.format(total)}
        />

        {accounts.map((account) => (
          <AccountCard
            key={account.id}
            active={selectedAccountId === account.id}
            onClick={() => onSelect(account.id)}
            color={account.color}
            icon={
              account.type === 'CREDIT_CARD' ? (
                <CreditCard className="h-4 w-4" />
              ) : (
                <Landmark className="h-4 w-4" />
              )
            }
            title={account.name}
            subtitle={
              account.institution
                ? `${account.institution} · ${BankAccountTypeLabel[account.type]}`
                : BankAccountTypeLabel[account.type]
            }
            value={formatAccount(account.currency, account.balance)}
            negative={account.balance < 0}
            footer={
              account.availableCredit !== null && account.creditLimit !== null
                ? `Disponível ${formatAccount(account.currency, account.availableCredit)} de ${formatAccount(account.currency, account.creditLimit)}`
                : undefined
            }
          />
        ))}

        <CreditCardDialog
          trigger={
            <Button
              variant="outline"
              className="h-auto min-h-11 gap-2 rounded-2xl border-dashed py-3 text-muted-foreground"
            >
              <Plus className="h-5 w-5" />
              Novo cartão
            </Button>
          }
        />
      </div>
    </SkeletonWrapper>
  )
}

export default AccountsOverview

function AccountCard({
  active,
  onClick,
  color,
  icon,
  title,
  subtitle,
  value,
  negative,
  footer,
}: {
  active: boolean
  onClick: () => void
  color: string
  icon: React.ReactNode
  title: string
  subtitle: string
  value: string
  negative?: boolean
  footer?: string
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        'flex min-w-0 flex-col gap-1 rounded-2xl border bg-card p-3 text-left transition-colors hover:bg-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600 dark:focus-visible:outline-violet-300 sm:p-4',
        active &&
          'border-violet-600 bg-violet-50 hover:bg-violet-100 dark:border-violet-300 dark:bg-violet-400/10 dark:hover:bg-violet-400/15',
      )}
    >
      <div className="flex w-full items-center gap-2 text-sm font-semibold">
        <span
          aria-hidden="true"
          className="grid size-7 shrink-0 place-items-center rounded-lg bg-muted"
        >
          {icon}
        </span>
        <span className="min-w-0 break-words">{title}</span>
        <span aria-hidden="true" className="ml-auto shrink-0">
          {active ? (
            <Check className="size-4 text-violet-700 dark:text-violet-200" />
          ) : (
            <span
              className="block size-2.5 rounded-full"
              style={{ backgroundColor: color }}
            />
          )}
        </span>
      </div>
      <span className="text-xs text-muted-foreground">{subtitle}</span>
      <span
        className={cn(
          'max-w-full break-words text-lg font-bold tabular-nums tracking-tight',
          negative ? 'text-rose-700 dark:text-rose-300' : 'text-foreground',
        )}
      >
        {value}
      </span>
      {footer && (
        <span className="text-xs text-muted-foreground">{footer}</span>
      )}
    </button>
  )
}
