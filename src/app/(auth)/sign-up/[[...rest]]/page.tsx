import AuthForm from '../../auth-form'
import { authDestination } from '../../auth-destination'
import { plans } from '@/lib/plan-catalog'
import { planChoiceFrom } from '@/lib/plan-choice'

export default function Page({ searchParams }: {
  searchParams: { redirect_url?: string; redirect?: string }
}) {
  const configuredTerms = process.env.AUTH_TERMS_URL
  let termsUrl = '/termos-de-servico'
  if (configuredTerms) {
    try {
      const url = new URL(configuredTerms)
      if (url.protocol === 'https:') termsUrl = url.href
    } catch {
      // Keep the published in-app terms if the override is invalid.
    }
  }
  const destination = authDestination(searchParams)
  const choice = planChoiceFrom(destination)
  return (
    <AuthForm
      mode="register"
      destination={destination}
      termsUrl={termsUrl}
      chosenPlan={choice ? plans[choice.plan].label : undefined}
    />
  )
}
