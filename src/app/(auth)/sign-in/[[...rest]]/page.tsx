import AuthForm from '../../auth-form'
import { authDestination } from '../../auth-destination'

export default function Page({ searchParams }: {
  searchParams: { redirect_url?: string; redirect?: string }
}) {
  return <AuthForm mode="login" destination={authDestination(searchParams)} />
}
