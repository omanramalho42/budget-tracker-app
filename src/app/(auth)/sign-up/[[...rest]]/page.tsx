import AuthForm from '../../auth-form'
import { authDestination } from '../../auth-destination'

export default function Page({ searchParams }: {
  searchParams: { redirect_url?: string; redirect?: string }
}) {
  const configuredTerms = process.env.AUTH_TERMS_URL
  let termsUrl: string | undefined
  if (configuredTerms) {
    try {
      const url = new URL(configuredTerms)
      if (url.protocol === 'https:') termsUrl = url.href
    } catch {
      // The register form shows the unavailable state for invalid configuration.
    }
  }
  return <AuthForm mode="register" destination={authDestination(searchParams)} termsUrl={termsUrl} />
}
