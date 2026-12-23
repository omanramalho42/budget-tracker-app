import 'server-only'
import { isAlertLanguage, type AlertLanguage } from '@/lib/alert-languages'
import { userAlertLanguage } from '@/lib/budget-delivery'
import { prisma } from '@/lib/prisma'
import { chatLanguageOf, languageFromNumber } from './languages'
import { TEXTS } from './texts'

/** Idioma da conversa com um número, tenha ele conta vinculada ou não. */
export async function getContact(from: string, userId: string | null) {
  const [row, user] = await Promise.all([
    prisma.whatsAppContact.findUnique({ where: { from } }),
    userId ? userAlertLanguage(userId) : null,
  ])
  const saved = isAlertLanguage(row?.language) ? row.language : null
  const code = user ? user.language : (saved ?? languageFromNumber(from))
  const chat = chatLanguageOf(code)
  return {
    chat,
    t: TEXTS[chat],
    /** Escolha feita pela pessoa, na conversa ou em Configurações. */
    chosen: user ? user.chosen : saved,
    /** Escolha feita nesta conversa, antes de vincular a conta. */
    saved,
    /** Já perguntamos o idioma a este número alguma vez? */
    asked: row !== null,
    /** A última pergunta sobre o idioma ainda espera resposta? */
    waiting: Boolean(row?.askedAt),
  }
}

export async function markLanguageAsked(from: string) {
  const askedAt = new Date()
  await prisma.whatsAppContact.upsert({
    where: { from },
    create: { from, askedAt },
    update: { askedAt },
  })
}

/** Grava a escolha. Os avisos de orçamento passam a segui-la também. */
export async function saveLanguage(
  from: string,
  userId: string | null,
  language: AlertLanguage,
) {
  await prisma.$transaction([
    prisma.whatsAppContact.upsert({
      where: { from },
      create: { from, language },
      update: { language, askedAt: null },
    }),
    ...(userId
      ? [
          prisma.user.update({
            where: { id: userId },
            data: { messageLanguage: language },
          }),
        ]
      : []),
  ])
}

/** Idioma da conversa de quem tem conta, para as funções do Inngest. */
export async function userChatLanguage(userId: string) {
  return chatLanguageOf((await userAlertLanguage(userId)).language)
}

export const userTexts = async (userId: string) =>
  TEXTS[await userChatLanguage(userId)]
