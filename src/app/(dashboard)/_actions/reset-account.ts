'use server'

import { getTranslations } from 'next-intl/server'
import { revalidatePath } from 'next/cache'

import { finishCall } from '@/lib/assistant/voice'
import { getNotificationUserId } from '@/lib/notifications'
import { prisma } from '@/lib/prisma'
import { resetAccount } from '@/lib/reset-account'
import { requestPriceSync } from '@/lib/shared-prices'
import { leaveEverything } from '@/lib/social'

/** Apaga os dados de quem está logado e devolve a conta ao primeiro uso. */
export async function ResetAccount() {
  const userId = await getNotificationUserId()
  if (!userId) {
    const t = await getTranslations('SettingsErrors')
    throw new Error(t('pleaseSignInAgain'))
  }
  // sem o registro da chamada, ninguém encerraria a sessão de voz aberta
  const calls = await prisma.voiceCall.findMany({
    where: { userId, endedAt: null },
    select: { id: true },
  })
  await Promise.allSettled(calls.map(({ id }) => finishCall(id)))
  // antes de apagar, para o cofrinho em conjunto ficar com os outros
  await leaveEverything(userId)
  await resetAccount(prisma, userId)
  // retira do mapa de preços o que veio dos cupons apagados
  await requestPriceSync(userId)
  revalidatePath('/', 'layout')
}
