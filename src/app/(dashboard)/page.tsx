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
import { AssistantAlerts } from './assistente/custom-assistants'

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

  const accountCount = await prisma.bankAccount.count({ where: { userId: userDb.id } })
  if (accountCount === 0) redirect('/wizard')

  return (
    <main className="mx-auto w-full max-w-screen-2xl space-y-8 px-4 py-6 sm:px-6 lg:px-8">
      <header className="flex flex-col gap-4 border-b pb-6 lg:flex-row lg:items-center lg:justify-between">
        <h1 className="break-words text-2xl font-bold sm:text-3xl">
          {t('greeting', { firstName: userDb.firstName ?? '' })}
        </h1>
        <div className="grid grid-cols-1 gap-2 min-[360px]:grid-cols-2 sm:flex sm:flex-wrap sm:items-center">
          <CreateTransactionDialog
            trigger={
              <Button
                variant={'outline'}
                className="w-full border-emerald-500 bg-emerald-950 text-white hover:bg-emerald-900 hover:text-white sm:w-auto"
              >
                {t('newDeposit')}
              </Button>
            }
            type="income"
          />
          <CreateTransactionDialog
            trigger={
              <Button
                variant={'outline'}
                className="min-h-11 w-full gap-2 rounded-xl px-3 sm:w-auto"
              >
                {t('newWithdrawal')}
              </Button>
            }
            type="expanse"
          />
          <ImportInvoiceButton />
        </div>
      </header>
      <AssistantAlerts />
      <Overview key={userSettings.userId} userSettings={userSettings} />
      <History userSettings={userSettings} />
    </main>
  )
}
