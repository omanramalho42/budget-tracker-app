import { currentUser } from '@clerk/nextjs/server'
import { Prisma, Role } from '@prisma/client'
import { prisma } from './prisma'
import { sendWelcomeForNewUser } from './welcome-email'

const PLAN_CONFIG = {
  USER: { aiLimit: 5, voice: false },
  STARTER: { aiLimit: 50, voice: true },
  PREMIUM: { aiLimit: 500, voice: true },
  ADMIN: { aiLimit: 999, voice: true },
}

type ClerkUser = NonNullable<Awaited<ReturnType<typeof currentUser>>>

export async function syncCurrentUser(authenticatedUser?: ClerkUser) {
  const clerkUser = authenticatedUser ?? await currentUser()
  if (!clerkUser) return null
  let existing = await prisma.user.findUnique({ where: { clerkUserId: clerkUser.id } })
  const email = clerkUser.primaryEmailAddress?.emailAddress
    ?? clerkUser.emailAddresses[0]?.emailAddress
    ?? clerkUser.externalAccounts.find((account) => account.emailAddress)?.emailAddress
    ?? existing?.email
  if (!email) {
    console.error('Authenticated Clerk user has no email address; cannot create required database profile.')
    return null
  }
  let created = false
  if (!existing) {
    try {
      existing = await prisma.user.create({
        data: {
          clerkUserId: clerkUser.id, email, firstName: clerkUser.firstName?.trim(),
          lastName: clerkUser.lastName, imageUrl: clerkUser.imageUrl,
          usage: { create: { aiLimit: PLAN_CONFIG.USER.aiLimit, canUseVoice: PLAN_CONFIG.USER.voice } },
        },
      })
      created = true
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2002') throw error
      existing = await prisma.user.findUnique({ where: { clerkUserId: clerkUser.id } })
      if (!existing) throw error
    }
  }
  const role: Role = existing.role
  const user = await prisma.user.update({
    where: { clerkUserId: clerkUser.id },
    data: {
      email, firstName: clerkUser.firstName?.trim(), lastName: clerkUser.lastName,
      imageUrl: clerkUser.imageUrl,
      usage: { upsert: {
        create: { aiLimit: PLAN_CONFIG[role].aiLimit, canUseVoice: PLAN_CONFIG[role].voice },
        update: { aiLimit: PLAN_CONFIG[role].aiLimit, canUseVoice: PLAN_CONFIG[role].voice },
      } },
    },
    include: { usage: true, settings: true },
  })
  if (created) await sendWelcomeForNewUser(email, clerkUser.firstName ?? '')
  return user
}
