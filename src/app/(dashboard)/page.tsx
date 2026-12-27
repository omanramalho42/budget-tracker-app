import { getLocale, getTranslations } from 'next-intl/server'
import React from 'react'

import { redirect } from 'next/navigation'

import { currentUser } from '@clerk/nextjs/server'
import { CreditCard, Plus } from 'lucide-react'

import { Button } from '@/components/ui/button'
import CreateTransactionDialog from './_components/create-transaction-dialog'
import Overview from './_components/overview'
import History from './_components/history'
import ImportInvoiceButton from './_components/import-invoice-button'
import { TrailCard } from '@/components/trail/trail-card'
import { DiagnosisCard } from '@/components/diagnosis/diagnosis-card'
import { AssistantAlerts } from './assistente/custom-assistants'
import CreditCardDialog from './_components/credit-card-dialog'

import { prisma } from '@/lib/prisma'
import { syncCurrentUser } from '@/lib/sync-user'

export default async function page() {
  const t = await getTranslations('DashboardPage')
  const locale = await getLocale()
  const user = await currentUser()

  if (!user) {
    redirect('/sign-in')
  }

  const findUser = () =>
    prisma.user.findUnique({ where: { clerkUserId: user.id } })
  let userDb = await findUser()
  if (!userDb) {
    // logo depois do cadastro, a conta ainda pode não existir no banco
    await syncCurrentUser()
    userDb = await findUser()
  }

  if (!userDb) {
    userDb = await syncCurrentUser(user)
  }
  if (!userDb) {
    redirect('/wizard')
  }

  const userSettings = await prisma.userSettings.findUnique({
    where: {
      userId: userDb.id,
    },
  })

  if (!userSettings) {
    redirect('/wizard')
  }

  const accountCount = await prisma.bankAccount.count({
    where: { userId: userDb.id },
  })
  if (accountCount === 0) redirect('/wizard')

  return (
    <main
      data-tour="page"
      className="mx-auto w-full max-w-screen-xl space-y-6 px-4 py-6 sm:px-6 lg:px-8"
    >
      <header className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0 space-y-1">
          <h1 className="break-words text-2xl font-bold sm:text-3xl">
            {t('greeting', { firstName: userDb.firstName ?? '' })}
          </h1>
          <p className="text-sm text-muted-foreground">
            {new Intl.DateTimeFormat(locale, { dateStyle: 'full' }).format(
              new Date(),
            )}{' '}
            · {t('dashboardSubtitle')}
          </p>
        </div>
        <div
          data-tour="home-actions"
          className="grid grid-cols-1 gap-2.5 min-[360px]:grid-cols-2 sm:flex sm:flex-wrap sm:items-center lg:justify-end"
        >
          <CreateTransactionDialog
            trigger={
              <Button className="min-h-11 w-full gap-2 rounded-xl bg-orange-500 px-4 font-semibold text-white shadow-sm shadow-orange-500/20 transition-all hover:bg-orange-600 hover:shadow-md hover:shadow-orange-500/20 sm:w-auto">
                <Plus aria-hidden="true" className="size-4" />
                {t('newTransaction')}
              </Button>
            }
            type="expanse"
          />
          <ImportInvoiceButton />
          <CreditCardDialog
            trigger={
              <Button
                variant="outline"
                className="min-h-11 w-full gap-2 rounded-xl border-border/80 bg-card/70 px-4 font-medium shadow-sm transition-colors hover:border-orange-500/40 hover:bg-accent sm:w-auto"
              >
                <CreditCard
                  aria-hidden="true"
                  className="size-4 text-orange-400"
                />
                {t('newCard')}
              </Button>
            }
          />
        </div>
      </header>
      <div className="grid gap-3 lg:grid-cols-2 lg:items-stretch lg:[&>*]:h-full">
        <TrailCard />
        <AssistantAlerts />
      </div>
      <DiagnosisCard userId={userDb.id} />
      <Overview
        key={userSettings.userId}
        userSettings={userSettings}
        history={<History userSettings={userSettings} />}
      />
    </main>
  )
}
