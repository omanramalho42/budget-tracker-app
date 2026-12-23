import 'server-only'
import { auth, currentUser } from '@clerk/nextjs/server'
import { cache } from 'react'

/**
 * Só a conta cujo e-mail principal, verificado no Clerk, é o ADMIN_EMAIL. Não
 * usa o `role` do banco, que serve para os limites de cada plano.
 */
export const isAdmin = cache(async () => {
  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase()
  if (!adminEmail) return false
  const { userId } = await auth()
  if (!userId) return false
  // roda no layout: se o Clerk falhar, some o painel, e não o app inteiro
  const user = await currentUser().catch(() => null)
  const email = user?.primaryEmailAddress
  return (
    email?.verification?.status === 'verified' &&
    email.emailAddress.toLowerCase() === adminEmail
  )
})
