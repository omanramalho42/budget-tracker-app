import { CurrencyComboBox } from '@/components/currency-combo-box'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { currentUser } from '@clerk/nextjs/server'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import React from 'react'

import { WizardAccounts } from './_components/wizard-accounts'

async function page() {
  const user = await currentUser()

  if (!user) {
    redirect('/sign-in?redirect=wizard')
  }

  return (
    <div className="container flex max-w-2xl flex-col items-center justify-between gap-4">
      <div>
        <h1 className="text-center text-3xl">
          Bem vindo
          <span className="ml-2 font-bold">{user.firstName} 👋</span>
        </h1>
        <h2 className="mt-4 text-center text-base text-muted-foreground">
          Vamos começar com suas finanças pessoais.
        </h2>
        <h3 className="mt-2 text-center text-sm text-muted-foreground">
          Você pode mudar essas configurações a qualquer momento.
        </h3>
      </div>
      <Separator />
      <Card className="w-full">
        <CardHeader>
          <CardTitle>Moeda</CardTitle>
          <CardDescription>
            Defina sua moeda padrão. Ela é usada nas transações e nos novos
            cartões.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <CurrencyComboBox />
        </CardContent>
      </Card>
      <Card className="w-full">
        <CardHeader>
          <CardTitle>
            Cartões{' '}
            <span className="text-sm font-normal text-muted-foreground">
              (opcional)
            </span>
          </CardTitle>
          <CardDescription>
            Cadastre seus cartões com limite, dia do fechamento e dia do
            vencimento. Você pode adicionar outros depois em Gerenciar.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <WizardAccounts />
        </CardContent>
      </Card>
      <Separator />
      <Button className="w-full" asChild>
        <Link href="/">Estou pronto, leve-me para o dashboard</Link>
      </Button>
    </div>
  )
}

export default page
