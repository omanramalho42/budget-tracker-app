'use client'

import { useTranslations } from 'next-intl'
import React, { useEffect, useMemo } from 'react'

import { UserSettings } from '@prisma/client'

import SkeletonWrapper from '@/components/skeleton-wrapper'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'

import { GetFormatterForCurrency } from '@/lib/helpers'
import { cardLook } from '@/lib/card-styles'
import { cn } from '@/lib/utils'
import { BankAccountTypeLabel } from '@/schema/account'

import { useAccounts } from './account-picker'
import CreditCardDialog from './credit-card-dialog'

import { CreditCard, Landmark, Plus, Wallet } from 'lucide-react'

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
  const t = useTranslations('AccountsOverview')
  const tType = useTranslations('Validation')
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
      <div className="flex w-full min-w-0 gap-2 overflow-x-auto pb-2 sm:flex-wrap">
        <AccountCard
          active={!selectedAccountId}
          onClick={() => onSelect(null)}
          color="#64748b"
          icon={<Wallet className="h-4 w-4" />}
          title={t('allCards')}
          subtitle={
            otherCurrencies > 0
              ? t('cardsInCurrency', { count: sameCurrency.length, currency: userSettings.currency, otherCurrencies })
              : t('cardCount', { count: accounts.length })
          }
          value={formatter.format(total)}
        />

        {accounts.map((account) => (
          <AccountCard
            key={account.id}
            active={selectedAccountId === account.id}
            onClick={() => onSelect(account.id)}
            color={account.color}
            cardStyle={account.cardStyle}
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
                ? `${account.institution} · ${tType(BankAccountTypeLabel[account.type])}`
                : tType(BankAccountTypeLabel[account.type])
            }
            value={formatAccount(account.currency, account.balance)}
            negative={account.balance < 0}
            footer={
              account.availableCredit !== null && account.creditLimit !== null
                ? t('availableOf', { currency: formatAccount(account.currency, account.availableCredit), currency2: formatAccount(account.currency, account.creditLimit) })
                : undefined
            }
          />
        ))}

        <CreditCardDialog
          trigger={
            <Button
              variant="outline"
              className="h-auto min-w-[140px] flex-col gap-1 border-dashed py-4 text-muted-foreground"
            >
              <Plus className="h-5 w-5" />
              {t('newCard')}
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
  cardStyle,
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
  cardStyle?: string | null
  icon: React.ReactNode
  title: string
  subtitle: string
  value: string
  negative?: boolean
  footer?: string
}) {
  const look = cardLook(cardStyle, color)
  return (
    <Card
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onClick()
        }
      }}
      className={cn(
        'flex min-w-[200px] cursor-pointer flex-col gap-1 border-l-4 p-4 transition-colors hover:bg-accent/50',
        active && 'bg-accent ring-1 ring-primary/40',
      )}
      style={{ borderLeftColor: look.kind === 'art' ? look.border : color }}
    >
      <div className="flex items-center gap-2 text-sm font-medium">
        {look.kind === 'classic' ? (
          <span style={{ color }}>{icon}</span>
        ) : (
          // miniatura do visual escolhido
          <span
            aria-hidden
            className="h-7 w-11 shrink-0 rounded border border-foreground/20 bg-cover bg-origin-border"
            style={{
              backgroundColor: look.base,
              backgroundImage:
                look.kind === 'art' ? `url(${look.image})` : undefined,
            }}
          />
        )}
        <span className="truncate">{title}</span>
      </div>
      <span className="truncate text-xs text-muted-foreground">{subtitle}</span>
      <span
        className={cn(
          'text-lg font-semibold',
          negative ? 'text-rose-500' : 'text-foreground',
        )}
      >
        {value}
      </span>
      {footer && (
        <span className="text-xs text-muted-foreground">{footer}</span>
      )}
    </Card>
  )
}
