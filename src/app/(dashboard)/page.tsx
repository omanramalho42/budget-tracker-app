import React from 'react'

import { redirect } from 'next/navigation'

import { currentUser } from '@clerk/nextjs/server'

import { Button } from '@/components/ui/button'
import CreateTransactionDialog from './_components/create-transaction-dialog'
import Overview from './_components/overview'
import History from './_components/history'

import { prisma } from '@/lib/prisma'
import ConnectBankButton from '@/components/connect-bank-button'
import BankAccounts from '@/components/bank-accounts'

export default async function page() {
  const user = await currentUser()

  if (!user) {
    redirect('/sign-in')
  }

  const userDb = await prisma.user.findFirst({
    where: {
      clerkUserId: user.id,
    },
  })

  if (!userDb) {
    redirect('/sign-in')
  }

  const userSettings = await prisma.userSettings.findUnique({
    where: {
      userId: userDb.id,
    },
  })

  if (!userSettings) {
    redirect('/wizard')
  }

  return (
    <div className="min-h-full w-full py-4 sm:py-6">
      {/* Cabeçalho */}
      <header className="border-b bg-card px-4 sm:px-6">
        <div className="flex flex-col gap-4 py-6 sm:py-8 lg:flex-row lg:items-center lg:justify-between lg:gap-6">
          <p className="break-words text-2xl font-bold sm:text-3xl">
            Olá, {userDb.firstName}! 👋
          </p>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:flex lg:flex-wrap lg:items-center">
            <ConnectBankButton />

            <CreateTransactionDialog
              trigger={
                <Button
                  variant={'outline'}
                  className="w-full border-emerald-500 bg-emerald-950 text-white hover:bg-emerald-900 hover:text-white lg:w-auto"
                >
                  Novo depósito 🤑
                </Button>
              }
              type="income"
            />
            <CreateTransactionDialog
              trigger={
                <Button
                  variant={'outline'}
                  className="w-full border-rose-500 bg-rose-950 text-white hover:bg-rose-900 hover:text-white lg:w-auto"
                >
                  Nova Retirada 😡
                </Button>
              }
              type="expanse"
            />
          </div>
        </div>
      </header>

      {/* Conteúdo */}
      <main className="space-y-6 px-4 pb-10 sm:px-6 lg:px-8">
        <Overview userSettings={userSettings} />
        <History userSettings={userSettings} />
        <BankAccounts userId={userDb.id} currency={userSettings.currency} />
      </main>
    </div>
  )
}