import { Landmark } from 'lucide-react'
import { getLocale, getTranslations } from 'next-intl/server'
import Link from 'next/link'
import { redirect } from 'next/navigation'

import { PageContainer, PageHeader } from '@/components/page-layout'
import { Button } from '@/components/ui/button'
import { sessionUserId } from '@/lib/assistant/session'
import {
  logMalvoError,
  MALVO_PAGE,
  malvoClient,
  malvoConfig,
  malvoItemReady,
} from '@/lib/malvo'
import { prisma } from '@/lib/prisma'
import {
  openFinanceBilling,
  openFinanceBillingConfigured,
} from '@/lib/open-finance-billing'

import {
  disconnectMalvo,
  importMalvoTransactions,
  manageOpenFinance,
  startMalvoConnection,
  subscribeOpenFinance,
} from './actions'
import { OpenFinanceGuide } from './open-finance-guide'
import { Submit } from './submit'

const statusKeys = {
  connectError: 'connectError',
  disconnectError: 'disconnectError',
  disconnected: 'disconnected',
  importError: 'importError',
  imported: 'imported',
  bankLimit: 'bankLimit',
  subscriptionRequired: 'subscriptionRequired',
  billingError: 'billingError',
} as const

type Search = {
  item?: string
  account?: string
  result?: string
  count?: string
}

function selection(item: string, account?: string) {
  const query = new URLSearchParams({ item })
  if (account) query.set('account', account)
  return MALVO_PAGE + '?' + query
}

export default async function OpenFinancePage({
  searchParams,
}: {
  searchParams: Search
}) {
  const userId = await sessionUserId()
  if (!userId) redirect('/sign-in')
  const [t, locale] = await Promise.all([
    getTranslations('OpenFinance'),
    getLocale(),
  ])
  const enabled = Boolean(malvoConfig())
  const billing = await openFinanceBilling(userId).catch((error) => {
    logMalvoError(error)
    return { active: false, customer: null, unavailable: true }
  })
  const connections = enabled
    ? await prisma.malvoConnection.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
      })
    : []
  const selected = connections.find(
    ({ itemId }) => itemId === searchParams.item,
  )
  const status = Object.hasOwn(statusKeys, searchParams.result ?? '')
    ? statusKeys[searchParams.result as keyof typeof statusKeys]
    : null
  const count = Number(searchParams.count) || 0

  return (
    <PageContainer>
      <PageHeader
        icon={<Landmark aria-hidden="true" className="size-6" />}
        title={t('title')}
        description={t('description')}
        actions={
          enabled &&
          billing.active &&
          connections.length === 0 && (
            <form action={startMalvoConnection}>
              <Submit>{t('connect')}</Submit>
            </form>
          )
        }
      />
      {enabled && openFinanceBillingConfigured() && (
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card p-4">
          <div>
            <h2 className="font-semibold">{t('addonTitle')}</h2>
            <p className="text-sm text-muted-foreground">
              {t(billing.active ? 'addonActive' : 'addonTerms')}
            </p>
          </div>
          {'unavailable' in billing ? (
            <p role="status">{t('billingError')}</p>
          ) : (
            <form
              action={billing.active ? manageOpenFinance : subscribeOpenFinance}
            >
              <Submit secondary={billing.active}>
                {t(billing.active ? 'manageAddon' : 'subscribeAddon')}
              </Submit>
            </form>
          )}
        </section>
      )}
      <OpenFinanceGuide />
      {status && (
        <p role="status">
          {status === 'imported' ? t('imported', { count }) : t(status)}
        </p>
      )}
      {!enabled && <p>{t('unavailable')}</p>}
      {enabled && billing.active && connections.length === 0 && (
        <p>{t('emptyConnections')}</p>
      )}
      {connections.length > 0 && (
        <div className="grid items-start gap-5 lg:grid-cols-[18rem_minmax(0,1fr)]">
          <section
            className="space-y-3 rounded-2xl border bg-card p-4"
            aria-label={t('connections')}
          >
            <h2 className="font-semibold">{t('connections')}</h2>
            <p className="text-sm text-muted-foreground">{t('linkedHint')}</p>
            <ul className="space-y-2">
              {connections.map(({ itemId, institution, createdAt }) => (
                <li key={itemId} className="rounded-xl border p-3">
                  <Link
                    href={selection(itemId)}
                    prefetch={false}
                    className="block font-medium text-primary hover:underline"
                    aria-current={
                      selected?.itemId === itemId ? 'true' : undefined
                    }
                  >
                    {institution ?? t('bank')}
                  </Link>
                  <p className="mb-2 text-xs text-muted-foreground">
                    {new Intl.DateTimeFormat(locale, {
                      dateStyle: 'medium',
                    }).format(createdAt)}
                  </p>
                  <form action={disconnectMalvo}>
                    <input type="hidden" name="item" value={itemId} />
                    <Submit secondary>{t('disconnect')}</Submit>
                  </form>
                </li>
              ))}
            </ul>
          </section>
          {!billing.active ? (
            <p>{t('subscriptionRequired')}</p>
          ) : selected ? (
            <BankData
              itemId={selected.itemId}
              userId={userId}
              accountId={searchParams.account}
            />
          ) : (
            <p>{t('selectConnection')}</p>
          )}
        </div>
      )}
    </PageContainer>
  )
}

async function BankData({
  itemId,
  userId,
  accountId,
}: {
  itemId: string
  userId: string
  accountId?: string
}) {
  const [t, locale] = await Promise.all([
    getTranslations('OpenFinance'),
    getLocale(),
  ])

  try {
    const api = await malvoClient()
    const item = await api.item(itemId)
    if (item.clientUserId !== userId) return <p>{t('loadError')}</p>
    if (!malvoItemReady(item)) {
      const pending = ['CREATING', 'UPDATING', 'LOGIN_IN_PROGRESS'].includes(
        item.status,
      )
      return (
        <div className="space-y-3">
          <p>{t(pending ? 'pendingBank' : 'needsAttention')}</p>
          <Button variant="outline" asChild>
            <a href={selection(itemId)}>{t('refresh')}</a>
          </Button>
        </div>
      )
    }
    const accounts = await api.accounts(itemId)
    const account = accountId
      ? accounts.find(({ id }) => id === accountId)
      : accounts[0]
    const [rows, destinations] = account
      ? await Promise.all([
          api.recentTransactions(account.id, account.currencyCode),
          prisma.bankAccount.findMany({
            where: {
              userId,
              currency: account.currencyCode,
              type:
                account.subtype === 'SAVINGS_ACCOUNT' ? 'SAVINGS' : 'CHECKING',
            },
            select: { id: true, name: true },
            orderBy: { name: 'asc' },
          }),
        ])
      : [[], []]

    return (
      <section className="min-w-0 space-y-4 rounded-2xl border bg-card p-4 sm:p-6">
        <h2 className="text-lg font-semibold">{t('bankAccounts')}</h2>
        {item.executionStatus === 'PARTIAL_SUCCESS' && (
          <p role="status">{t('partial')}</p>
        )}
        {accounts.length ? (
          <nav aria-label={t('bankAccounts')} className="flex flex-wrap gap-2">
            {accounts.map(({ id, name, currencyCode }) => (
              <Button
                key={id}
                variant={id === account?.id ? 'default' : 'outline'}
                asChild
              >
                <Link href={selection(itemId, id)} prefetch={false}>
                  {name} · {currencyCode}
                </Link>
              </Button>
            ))}
          </nav>
        ) : (
          <p>{t('noBankAccounts')}</p>
        )}
        {account && (
          <form action={importMalvoTransactions} className="space-y-4">
            <input type="hidden" name="item" value={itemId} />
            <input type="hidden" name="bankAccount" value={account.id} />
            <h3 className="font-semibold">{t('recentTransactions')}</h3>
            {rows.length ? (
              <>
                <label className="grid gap-1 text-sm font-medium">
                  {t('destination')}
                  <select
                    name="destination"
                    required
                    defaultValue="linked"
                    className="min-h-11 rounded-lg border bg-background px-3"
                  >
                    <option value="linked">{t('linkedDestination')}</option>
                    {destinations.map(({ id, name }) => (
                      <option value={id} key={id}>
                        {name}
                      </option>
                    ))}
                  </select>
                </label>
                <ul className="divide-y">
                  {rows.map((row) => (
                    <li key={row.id}>
                      <label className="flex min-h-12 items-center gap-3 py-2">
                        <input
                          type="checkbox"
                          name="transaction"
                          value={row.id}
                        />
                        <span className="min-w-0 flex-1 break-words text-sm">
                          {row.description}
                          <span className="block text-xs text-muted-foreground">
                            {new Intl.DateTimeFormat(locale, {
                              dateStyle: 'medium',
                              timeZone: 'UTC',
                            }).format(new Date(row.date.slice(0, 10)))}
                          </span>
                        </span>
                        <span className="shrink-0 text-sm tabular-nums">
                          {new Intl.NumberFormat(locale, {
                            style: 'currency',
                            currency: row.currencyCode,
                          }).format(
                            row.type === 'DEBIT'
                              ? -Math.abs(row.amount)
                              : Math.abs(row.amount),
                          )}
                        </span>
                      </label>
                    </li>
                  ))}
                </ul>
                <Submit>{t('importSelected')}</Submit>
              </>
            ) : (
              <p>{t('noTransactions')}</p>
            )}
          </form>
        )}
      </section>
    )
  } catch (error) {
    logMalvoError(error)
    return <p role="status">{t('loadError')}</p>
  }
}
