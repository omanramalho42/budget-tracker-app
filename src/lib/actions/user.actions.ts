import { prisma } from '@/lib/prisma'
import { isPendingEmail } from '@/lib/user-email'

/** Novidades só vão para quem ativou essa categoria de e-mail. */
export async function getAllUsersForNewsEmail() {
  const preferences = await prisma.budgetNotificationPreference.findMany({
    where: { newsEnabledAt: { not: null } },
    select: {
      userId: true,
      newsEnabledAt: true,
      user: { select: { email: true, firstName: true } },
    },
  })
  return preferences.flatMap(({ userId, newsEnabledAt, user }) =>
    newsEnabledAt && user.email && !isPendingEmail(user.email)
      ? [
          {
            id: userId,
            email: user.email,
            firstName: user.firstName ?? '',
            newsEnabledAt: newsEnabledAt.toISOString(),
          },
        ]
      : [],
  )
}
