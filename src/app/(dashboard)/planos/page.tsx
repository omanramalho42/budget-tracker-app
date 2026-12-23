import { redirect } from 'next/navigation'
import { PageContainer, PageHeader } from '@/components/page-layout'
import { Button } from '@/components/ui/button'
import { getNotificationUserId } from '@/lib/notifications'
import { billingOverview } from '@/lib/billing-access'
import { featureCredits, intervals, planPrice, plans, trialCredits, trialDays } from '@/lib/plan-catalog'
import { manageSubscription, startSubscription } from './actions'

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const date = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeZone: 'America/Fortaleza' })

export default async function PlansPage({ searchParams }: { searchParams: { pagamento?: string } }) {
  const userId = await getNotificationUserId()
  if (!userId) redirect('/sign-in')
  const { account, access, remaining } = await billingOverview(userId)
  const stripeReady = Boolean(process.env.STRIPE_SECRET_KEY && process.env.STRIPE_BILLING_APP_URL &&
    process.env.STRIPE_WEBHOOK_SECRET)
  const activeLabel = access?.plan === 'TRIAL' ? 'Período de teste'
    : access ? plans[access.plan].label : 'Sem plano ativo'

  return (
    <PageContainer>
      <PageHeader title="Planos e créditos" description="Escolha o plano de que precisa e acompanhe seus créditos." />
      {searchParams.pagamento === 'confirmando' && <p role="status">A assinatura aparece após a confirmação da Stripe.</p>}
      {searchParams.pagamento === 'erro' && <p role="alert">Não foi possível abrir a Stripe. Tente novamente.</p>}
      <section className="space-y-2 rounded-xl border bg-card p-5">
        <h2 className="text-lg font-semibold">{activeLabel}</h2>
        <p>{remaining} créditos disponíveis{access ? ' de ' + access.limit : ''}.</p>
        {access && (
          <p className="text-sm text-muted-foreground">
            {access.plan === 'TRIAL' ? 'Fim do teste' : 'Próximo ciclo de créditos'} em {date.format(access.end)}.
          </p>
        )}
        <p className="text-sm text-muted-foreground">
          O teste oferece {trialCredits} créditos por {trialDays} dias, sem cobrança automática. Os planos pagos renovam os créditos mensalmente, mesmo com cobrança trimestral ou anual.
        </p>
        {account.stripeCustomerId && <form action={manageSubscription}>
          <Button variant="outline" disabled={!stripeReady}>Gerenciar assinatura</Button>
        </form>}
      </section>
      {!stripeReady && <p className="mt-4 text-sm text-muted-foreground">As assinaturas ainda não estão disponíveis neste ambiente.</p>}
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        {(['PREMIUM', 'DELUXE'] as const).map((plan) => (
          <section key={plan} className="space-y-3 rounded-xl border bg-card p-5">
            <h2 className="text-xl font-semibold">{plans[plan].label}</h2>
            <p>{plans[plan].credits} créditos por mês</p>
            {intervals.map((months) => (
              <form key={months} action={startSubscription} className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
                <input type="hidden" name="plan" value={plan} />
                <input type="hidden" name="months" value={months} />
                <span>{brl.format(planPrice(plan, months) / 100)} {months === 1 ? 'por mês' : 'a cada ' + months + ' meses'}</span>
                <Button disabled={!stripeReady || Boolean(access && access.plan !== 'TRIAL')}>Assinar</Button>
              </form>
            ))}
          </section>
        ))}
      </div>
      <p className="my-6 text-sm text-muted-foreground">
        Cada mensagem no chat usa {featureCredits.chat} crédito, uma consulta no Economizar usa {featureCredits.savings} e uma leitura de comprovante usa {featureCredits.scan}. Faturas usam {featureCredits.invoicePage} por página. No WhatsApp, texto, áudio e comprovante usam {featureCredits.whatsappText}, {featureCredits.whatsappAudio} e {featureCredits.whatsappReceipt} créditos, respectivamente.
      </p>
    </PageContainer>
  )
}
