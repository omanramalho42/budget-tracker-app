import AuthForm from '../../auth-form'
import { authDestination } from '../../auth-destination'
import { currentUser } from '@clerk/nextjs/server'
import { redirect } from 'next/navigation'
import { plans } from '@/lib/plan-catalog'
import { planChoiceFrom } from '@/lib/plan-choice'

export default async function Page({ searchParams }: {
  searchParams: { redirect_url?: string; redirect?: string }
}) {
  const destination = authDestination(searchParams)
  if (await currentUser()) redirect(destination)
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
  const choice = planChoiceFrom(destination)
  return <AuthForm mode="register" destination={destination} termsUrl={termsUrl} chosenPlan={choice ? plans[choice.plan].label : undefined} />
}
