import { currentUser } from '@clerk/nextjs/server'
import { Role } from '@prisma/client'
import { prisma } from './prisma'
import { sendWelcomeOnce } from './welcome-email'

const PLAN_CONFIG = {
  USER: { aiLimit: 5, voice: false },
  STARTER: { aiLimit: 50, voice: true },
  PREMIUM: { aiLimit: 500, voice: true },
  ADMIN: { aiLimit: 999, voice: true },
}

export async function syncCurrentUser() {
  const clerkUser = await currentUser()
  if (!clerkUser) return null
  const email = clerkUser.emailAddresses[0]?.emailAddress
  if (!email) return null
  const existing = await prisma.user.findUnique({ where: { clerkUserId: clerkUser.id } })
  const role: Role = existing?.role ?? 'USER'
  const user = await prisma.user.upsert({
    where: { clerkUserId: clerkUser.id },
    create: {
      clerkUserId: clerkUser.id, email, firstName: clerkUser.firstName?.trim(),
      lastName: clerkUser.lastName, imageUrl: clerkUser.imageUrl,
      usage: { create: { aiLimit: PLAN_CONFIG[role].aiLimit, canUseVoice: PLAN_CONFIG[role].voice } },
    },
    update: {
      email, firstName: clerkUser.firstName?.trim(), lastName: clerkUser.lastName,
      imageUrl: clerkUser.imageUrl,
      usage: { upsert: {
        create: { aiLimit: PLAN_CONFIG[role].aiLimit, canUseVoice: PLAN_CONFIG[role].voice },
        update: { aiLimit: PLAN_CONFIG[role].aiLimit, canUseVoice: PLAN_CONFIG[role].voice },
      } },
    },
    include: { usage: true, settings: true },
  })
  if (Date.now() - user.createdAt.getTime() < 60 * 60 * 1000)
    await sendWelcomeOnce(clerkUser.id, email, clerkUser.firstName ?? '')
  return user
}
