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
import { WizardFinish } from './_components/wizard-finish'
import { DiagnosisLink } from './_components/diagnosis-link'
import { EmailSettings } from '@/app/(dashboard)/configuracoes/security-settings'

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
      {!user.emailAddresses.length && (
        <section className="w-full space-y-3">
          <p className="text-sm text-muted-foreground">Sua conta social não compartilhou um e-mail. Cadastre e confirme um endereço para receber avisos e mensagens do Budget Tracker.</p>
          <EmailSettings />
        </section>
      )}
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
          <CardTitle>Conta ou cartão</CardTitle>
          <CardDescription>
            Cadastre seus cartões com limite, dia do fechamento e dia do
            vencimento. Você pode adicionar outros depois em Gerenciar.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <WizardAccounts />
        </CardContent>
      </Card>
      <Card className="w-full">
        <CardHeader>
          <CardTitle>Diagnóstico financeiro</CardTitle>
          <CardDescription>
            Responda a um questionário para organizar sua situação financeira e planejar objetivos. Você tem três diagnósticos disponíveis.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <DiagnosisLink />
        </CardContent>
      </Card>
      <Separator />
      <WizardFinish />
    </div>
  )
}

export default page
