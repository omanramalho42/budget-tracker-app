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
  const user = await currentUser()

  if (!user) {
    redirect('/sign-in')
  }

  let userDb = await prisma.user.findFirst({
    where: {
      clerkUserId: user.id,
    },
  })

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
    <main className="mx-auto w-full max-w-6xl space-y-8 px-4 pb-12 pt-5 sm:px-6 sm:pt-8 lg:space-y-10">
      <header className="flex flex-col gap-6 rounded-3xl border border-violet-200 bg-gradient-to-br from-violet-100 via-violet-50 to-card p-5 dark:border-violet-400/25 dark:from-[#221b3b] dark:via-[#18152b] sm:p-8 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0 space-y-2">
          <p className="text-sm font-semibold text-violet-800 dark:text-violet-200">
            Painel financeiro
          </p>
          <h1 className="break-words text-3xl font-bold tracking-tight sm:text-4xl">
            Olá, {userDb.firstName}!
          </h1>
        </div>
        <div className="grid grid-cols-1 gap-2 min-[360px]:grid-cols-2 sm:flex sm:flex-wrap sm:items-center">
          <CreateTransactionDialog
            trigger={
              <Button className="min-h-11 w-full gap-2 rounded-xl bg-violet-700 px-3 text-white hover:bg-violet-800 focus-visible:ring-violet-600 dark:bg-violet-300 dark:text-violet-950 dark:hover:bg-violet-200 dark:focus-visible:ring-violet-300 sm:w-auto">
                <ArrowDownLeft aria-hidden="true" className="size-4 shrink-0" />
                Novo depósito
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
                <ArrowUpRight aria-hidden="true" className="size-4 shrink-0" />
                Nova retirada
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
