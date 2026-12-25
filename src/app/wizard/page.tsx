import { RegionPicker } from '@/components/region-picker'
import { currentUser } from '@clerk/nextjs/server'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { BadgeCheck, CreditCard, Mail, Sparkles, Wallet } from 'lucide-react'

import { CurrencyComboBox } from '@/components/currency-combo-box'
import { DiagnosisCard } from '@/components/diagnosis/diagnosis-card'
import { Button } from '@/components/ui/button'
import { EmailSettings } from '@/app/(dashboard)/configuracoes/security-settings'
import { prisma } from '@/lib/prisma'
import { isPendingEmail } from '@/lib/user-email'
import { WizardAccounts } from './_components/wizard-accounts'
import { WizardFinish } from './_components/wizard-finish'

function StepNumber({ children }: { children: string }) {
  return <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-violet-500/20 text-sm font-bold text-violet-200">{children}</span>
}

export default async function WizardPage() {
  const user = await currentUser()
  if (!user) redirect('/sign-in?redirect=wizard')

  const linkedProfile = await prisma.user.findUnique({ where: { clerkUserId: user.id }, select: { id: true, email: true } })
  const socialEmail = user.primaryEmailAddress?.emailAddress
    ?? user.emailAddresses[0]?.emailAddress
    ?? user.externalAccounts.find((account) => account.emailAddress)?.emailAddress
    ?? (linkedProfile?.email && !isPendingEmail(linkedProfile.email) ? linkedProfile.email : undefined)
  const hasVerifiedEmail = user.emailAddresses.some(
    (address) => address.id === user.primaryEmailAddressId && address.verification?.status === 'verified',
  )

  const quizLink = (
    <Button asChild variant="outline" className="min-h-11 w-full rounded-xl">
      <Link href="/inicio#diagnostico">Fazer o diagnóstico</Link>
    </Button>
  )

  return (
    <main data-tour="page" className="mx-auto w-full max-w-2xl space-y-5 px-4 pb-14 pt-6 text-foreground sm:px-6 sm:pt-10">
      <header className="rounded-3xl border border-violet-400/25 bg-gradient-to-br from-[#281b42] via-[#1d1730] to-[#181321] p-6 text-white shadow-[0_24px_70px_rgba(18,8,37,.22)] sm:p-8">
        <div className="mb-5 flex items-center gap-2 text-sm font-semibold text-violet-200"><Sparkles className="size-4" aria-hidden="true" /> Primeiros passos</div>
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Vamos organizar suas finanças{user.firstName ? `, ${user.firstName}` : ''}.</h1>
        <p className="mt-3 max-w-xl text-sm leading-6 text-violet-100/80">Escolha sua moeda e cadastre uma conta ou cartão para abrir o painel. Você pode ajustar tudo depois em Gerenciar.</p>
        <div className="mt-6 flex flex-wrap gap-2 text-xs text-violet-100" aria-label="Etapas de configuração">
          <span className="rounded-full border border-violet-400/30 bg-violet-400/10 px-3 py-2">1 · Moeda</span>
          <span className="rounded-full border border-violet-400/30 bg-violet-400/10 px-3 py-2">2 · Conta ou cartão</span>
          <span className="rounded-full border border-violet-400/30 bg-violet-400/10 px-3 py-2">3 · Diagnóstico</span>
        </div>
      </header>

      {!hasVerifiedEmail && (
        <section aria-labelledby="wizard-email-title" className="space-y-4 rounded-3xl border border-violet-400/25 bg-card p-5 sm:p-6">
          <div className="flex items-start gap-3"><Mail aria-hidden="true" className="mt-1 size-5 shrink-0 text-violet-300" /><div><h2 id="wizard-email-title" className="text-lg font-semibold">Confirme seu e-mail</h2><p className="mt-1 break-words text-sm leading-6 text-muted-foreground">{socialEmail ? `Seu acesso social sugere ${socialEmail}. Confirme esse endereço ou informe outro para receber avisos e a mensagem de boas-vindas.` : 'Seu provedor social não compartilhou um endereço de e-mail com o Clerk. Informe o mesmo e-mail que usou no Google ou GitHub, ou escolha outro endereço seu.'}</p></div></div>
          <EmailSettings suggestedEmail={socialEmail} />
        </section>
      )}

      <section data-tour="wizard-region" aria-labelledby="wizard-region-title" className="rounded-3xl border bg-card p-5 sm:p-6">
        <h2 id="wizard-region-title" className="mb-3 text-lg font-semibold">País e idioma</h2>
        <RegionPicker applyDefaults />
      </section>

      <section aria-labelledby="wizard-currency-title" className="rounded-3xl border bg-card p-5 sm:p-6">
        <div className="mb-5 flex items-start gap-3"><StepNumber>1</StepNumber><div><h2 id="wizard-currency-title" className="flex items-center gap-2 text-lg font-semibold"><Wallet className="size-5 text-violet-300" aria-hidden="true" /> Moeda padrão</h2><p className="mt-1 text-sm leading-6 text-muted-foreground">Define como os valores aparecem nas transações e nos novos cartões.</p></div></div>
        <CurrencyComboBox />
      </section>

      <section data-tour="wizard-account" aria-labelledby="wizard-account-title" className="rounded-3xl border bg-card p-5 sm:p-6">
        <div className="mb-5 flex items-start gap-3"><StepNumber>2</StepNumber><div><h2 id="wizard-account-title" className="flex items-center gap-2 text-lg font-semibold"><CreditCard className="size-5 text-violet-300" aria-hidden="true" /> Conta ou cartão</h2><p className="mt-1 text-sm leading-6 text-muted-foreground">Cadastre pelo menos uma conta ou cartão. Para cartões, informe limite, fechamento e vencimento; você poderá adicionar outros depois.</p></div></div>
        <WizardAccounts />
      </section>

      <section data-tour="wizard-diagnosis" aria-labelledby="wizard-diagnosis-title" className="rounded-3xl border bg-card p-5 sm:p-6">
        <div className="mb-5 flex items-start gap-3"><StepNumber>3</StepNumber><div><h2 id="wizard-diagnosis-title" className="flex items-center gap-2 text-lg font-semibold"><BadgeCheck className="size-5 text-violet-300" aria-hidden="true" /> Diagnóstico financeiro</h2><p className="mt-1 text-sm leading-6 text-muted-foreground">Veja sua nota, seu perfil e por onde começar. Se você já fez o quiz neste navegador, o resultado aparece aqui.</p></div></div>
        {linkedProfile ? <DiagnosisCard userId={linkedProfile.id}>{quizLink}</DiagnosisCard> : quizLink}
      </section>

      <div className="rounded-3xl border border-violet-400/25 bg-violet-500/10 p-5 sm:p-6"><WizardFinish /></div>
    </main>
  )
}
