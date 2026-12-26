import { getTranslations } from 'next-intl/server'
import React from 'react'

import { redirect } from 'next/navigation'

import { currentUser } from '@clerk/nextjs/server'
import { ArrowDownLeft, ArrowUpRight } from 'lucide-react'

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
      <header className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <h1 className="break-words text-2xl font-bold sm:text-3xl">
          {t('greeting', { firstName: userDb.firstName ?? '' })}
        </h1>
        <div
          data-tour="home-actions"
          className="grid grid-cols-1 gap-2 min-[360px]:grid-cols-2 sm:flex sm:flex-wrap sm:items-center"
        >
          <CreateTransactionDialog
            trigger={
              <Button className="w-full bg-emerald-600 text-white hover:bg-emerald-700 sm:w-auto">
                <ArrowDownLeft aria-hidden="true" className="size-4" />
                {t('newDeposit')}
              </Button>
            }
            type="income"
          />
          <CreateTransactionDialog
            trigger={
              <Button className="min-h-11 w-full gap-2 rounded-xl bg-rose-600 px-3 text-white hover:bg-rose-700 sm:w-auto">
                <ArrowUpRight aria-hidden="true" className="size-4" />
                {t('newWithdrawal')}
              </Button>
            }
            type="expanse"
          />
          <ImportInvoiceButton />
          <CreditCardDialog
            trigger={
              <Button variant="outline" className="w-full sm:w-auto">
                {t('newCard')}
              </Button>
            }
          />
        </div>
      </header>
      <div className="grid gap-3 lg:grid-cols-2 lg:[&>*]:h-full">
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
