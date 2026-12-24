'use server'

import { getTranslations } from 'next-intl/server'
import { requirePlanAccess } from '@/lib/billing-access'
import { redirect } from 'next/navigation'

import { currentUser } from '@clerk/nextjs/server'

import { prisma } from '@/lib/prisma'
import {
  LINK_CODE_TTL_MS,
  fixedSendersFor,
  generateLinkCode,
  whatsappAddress,
  whatsappDigits,
} from '@/lib/twilio-whatsapp'

async function getUserDb() {
  const user = await currentUser()
  if (!user) redirect('/sign-in')

  const userDb = await prisma.user.findFirst({
    where: { clerkUserId: user.id },
  })
  if (!userDb) throw new Error('User not found')
  return userDb
}

function botNumber() {
  const from = process.env.TWILIO_WHATSAPP_FROM
  return from && whatsappAddress.test(from) ? whatsappDigits(from) : null
}

export type WhatsAppLinkState = {
  enabled: boolean
  botNumber: string | null
  linkedNumber: string | null
  /** vínculos fixos do servidor; não podem ser desfeitos pelo app */
  fixedNumbers: string[]
  linkedAt: string | null
  code: string | null
  codeExpiresAt: string | null
}

export async function GetWhatsAppLink(): Promise<WhatsAppLinkState> {
  const user = await getUserDb()
  const bot = botNumber()
  const codeValid =
    !!user.whatsappLinkCode &&
    !!user.whatsappLinkCodeExpiresAt &&
    user.whatsappLinkCodeExpiresAt.getTime() > Date.now()

  return {
    enabled: !!bot,
    botNumber: bot,
    linkedNumber: user.whatsappNumber
      ? whatsappDigits(user.whatsappNumber)
      : null,
    fixedNumbers: fixedSendersFor(user.id).map(whatsappDigits),
    linkedAt: user.whatsappLinkedAt?.toISOString() ?? null,
    code: codeValid ? user.whatsappLinkCode : null,
    codeExpiresAt: codeValid
      ? user.whatsappLinkCodeExpiresAt!.toISOString()
      : null,
  }
}

export async function StartWhatsAppLink() {
  const t = await getTranslations('WhatsAppErrors')
  const user = await getUserDb()
  await requirePlanAccess(user.id)
  if (!botNumber()) throw new Error(t('theWhatsappIntegrationIsntSetUp'))

  // código único: em caso raro de colisão, tenta de novo
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      await prisma.user.update({
        where: { id: user.id },
        data: {
          whatsappLinkCode: generateLinkCode(),
          whatsappLinkCodeExpiresAt: new Date(Date.now() + LINK_CODE_TTL_MS),
        },
      })
      return GetWhatsAppLink()
    } catch (error) {
      if ((error as { code?: string })?.code !== 'P2002') throw error
    }
  }
  throw new Error(t('couldntGenerateTheCode'))
}

export async function UnlinkWhatsApp() {
  const user = await getUserDb()
  await prisma.user.update({
    where: { id: user.id },
    data: {
      whatsappNumber: null,
      whatsappLinkedAt: null,
      whatsappLinkCode: null,
      whatsappLinkCodeExpiresAt: null,
    },
  })
  return GetWhatsAppLink()
}
