import { prisma } from './prisma'
import { isMailConfigured, sendWelcomeEmail } from './nodemailer'

export async function sendWelcomeOnce(clerkUserId: string, email: string, name: string) {
  if (!isMailConfigured) return false
  const claim = await prisma.user.updateMany({
    where: { clerkUserId, welcomeEmailSentAt: null },
    data: { welcomeEmailSentAt: new Date() },
  })
  if (!claim.count) return false
  try {
    await sendWelcomeEmail({ email, name, intro: '' })
    return true
  } catch (error) {
    await prisma.user.updateMany({ where: { clerkUserId }, data: { welcomeEmailSentAt: null } })
    console.error('Welcome email failed:', error)
    return false
  }
}
