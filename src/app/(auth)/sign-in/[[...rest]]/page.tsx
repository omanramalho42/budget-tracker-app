import AuthForm from '../../auth-form'
import { authDestination } from '../../auth-destination'
import { currentUser } from '@clerk/nextjs/server'
import { redirect } from 'next/navigation'

export default async function Page({ searchParams }: {
  searchParams: { redirect_url?: string; redirect?: string }
}) {
  const destination = authDestination(searchParams)
  if (await currentUser()) redirect(destination)
  return <AuthForm mode="login" destination={destination} />
}
