import 'server-only'
import { createTranslator } from 'next-intl'
import twilio from 'twilio'

import { isLanguage, type Language } from '@/i18n/config'
import { MESSAGES } from '@/i18n/messages'
import { appUrl } from '@/lib/app-url'
import { approvedTemplates } from '@/lib/budget-delivery'
import {
  debtorTemplateNames,
  debtorTexts,
  parseRequest,
  requestText,
  saysPaid,
} from '@/lib/debtor-messages'
import { claimable, claimPaid } from '@/lib/debtor-claims'
import { failDebtorMessage, updateDebtorMessage } from '@/lib/debtor-log'
import { asksToLeave } from '@/lib/lead-gifts'
import { prisma } from '@/lib/prisma'
import { inviterName } from '@/lib/reminders'
import { whatsappAddress, whatsappDigits } from '@/lib/twilio-whatsapp'

/**
 * Remetente dos lembretes a quem deve, ou nulo com o recurso desligado. Fica em
 * uma variável própria para poder ser outro número: uma punição da Meta não
 * deve parar o assistente.
 */
export function debtorSender() {
  const {
    TWILIO_ACCOUNT_SID: accountSid,
    TWILIO_AUTH_TOKEN: authToken,
    TWILIO_DEBTOR_WHATSAPP_FROM: from,
  } = process.env
  return accountSid && authToken && from && whatsappAddress.test(from)
    ? { accountSid, authToken, from }
    : null
}

/** Remetente e modelo do idioma, só depois da aprovação da Meta. */
async function approvedSender(language: Language) {
  const sender = debtorSender()
  if (!sender) return null
  const templates = await approvedTemplates(sender)
  const template = debtorTemplateNames(language)
    .map((name) => templates.get(name))
    .find((item) => item?.status === 'approved')
  return template ? { ...sender, contentSid: template.sid } : null
}

/** Abre a conversa com o aceite pronto, ou nulo se o canal não está no ar. */
export async function acceptLink(token: string, language: Language) {
  const sender = await approvedSender(language)
  return (
    sender &&
    `https://wa.me/${whatsappDigits(sender.from)}?text=${encodeURIComponent(requestText(language, token))}`
  )
}

/**
 * Resposta ao aceite, ao aviso de que pagou ou ao pedido para parar, ou nulo se a mensagem é outra. O
 * aceite vem do próprio WhatsApp da pessoa: ninguém aceita por outro número.
 */
export async function answerDebtor(from: string, text: string | undefined) {
  if (asksToLeave(text)) {
    const invite = await prisma.reminderInvite.findFirst({
      where: { whatsapp: from },
      orderBy: { acceptedAt: 'desc' },
      select: { language: true },
    })
    if (!invite) return null
    await prisma.reminderInvite.updateMany({
      where: { whatsapp: from },
      data: { declinedAt: new Date(), whatsapp: null },
    })
    return debtorTexts[isLanguage(invite.language) ? invite.language : 'pt']
      .left
  }

  if (saysPaid(text)) return answerPaid(from)

  const request = parseRequest(text)
  if (!request) return null
  const { language, code } = request
  const texts = debtorTexts[language]
  const invite = await prisma.reminderInvite.findFirst({
    where: { token: { startsWith: code }, reminder: { settledAt: null } },
    select: { id: true, whatsapp: true },
  })
  if (!invite) return texts.closed
  if (invite.whatsapp === from) return texts.accepted
  const { count } = await prisma.reminderInvite.updateMany({
    where: { id: invite.id, acceptedAt: null, declinedAt: null },
    // um email informado antes e nunca confirmado não vale mais
    data: { whatsapp: from, language, acceptedAt: new Date(), email: null },
  })
  return count ? texts.accepted : texts.closed
}

/** Com mais de um combinado, a pessoa escolhe na página: não adivinhamos qual. */
async function answerPaid(from: string) {
  const invites = await prisma.reminderInvite.findMany({
    where: { whatsapp: from, ...claimable },
    orderBy: { reminder: { dueDate: 'asc' } },
    select: {
      token: true,
      language: true,
      paidClaimedAt: true,
      reminder: {
        select: {
          dueDate: true,
          user: { select: { firstName: true, lastName: true } },
        },
      },
    },
  })
  if (!invites.length) return null
  const [{ language: saved }] = invites
  const language = isLanguage(saved) ? saved : 'pt'
  const texts = debtorTexts[language]
  const open = invites.filter(({ paidClaimedAt }) => !paidClaimedAt)
  if (!open.length) return texts.alreadyTold
  const nameOf = ({ reminder }: (typeof open)[number]) =>
    inviterName(reminder.user) ||
    createTranslator({
      locale: language,
      messages: MESSAGES[language],
      namespace: 'DebtorInvite',
    })('someoneInText')
  if (open.length > 1) {
    const date = new Intl.DateTimeFormat(language, {
      dateStyle: 'short',
      timeZone: 'UTC',
    })
    return [
      texts.choose,
      ...open
        .slice(0, 10)
        .map(
          (invite) =>
            `${nameOf(invite)}, ${date.format(invite.reminder.dueDate)}: ${appUrl(`/lembrete/${invite.token}`)}`,
        ),
    ].join('\n')
  }
  await claimPaid(open[0].token)
  return texts.told.replace('{{1}}', () => nameOf(open[0]))
}

/**
 * Envia o lembrete no máximo uma vez. `claim` marca o envio antes de ele sair,
 * devolve o registro dele (nulo se já saiu) e só é desfeito quando a Twilio responde que não aceitou: sem resposta, a
 * mensagem pode ter saído, e repetir incomodaria a pessoa.
 */
export async function sendDebtorWhatsApp(
  { to, language, name }: { to: string; language: Language; name: string },
  claim: () => Promise<string | null>,
  release: () => Promise<unknown>,
) {
  const sender = await approvedSender(language)
  if (!sender) throw new Error('Lembrete por WhatsApp fora do ar.')
  const id = await claim()
  if (!id) return
  try {
    await twilio(sender.accountSid, sender.authToken, {
      timeout: 8000,
    }).messages.create({
      from: sender.from,
      to,
      contentSid: sender.contentSid,
      contentVariables: JSON.stringify({ 1: name }),
      statusCallback: appUrl(`/api/twilio/lembretes/entrega?id=${id}`),
    })
    await updateDebtorMessage(id, 'sent', undefined).catch((reason) =>
      console.error('Falha ao registrar o lembrete.', reason),
    )
  } catch (error) {
    if (!(error instanceof twilio.RestException)) throw error
    await failDebtorMessage(id, `twilio_${error.code ?? error.status}`)
    // número ou modelo recusado: repetir não mudaria o resultado
    if (error.status === 400) {
      console.error(`A Twilio recusou o lembrete (código ${error.code})`)
      return
    }
    await release()
    throw error
  }
}
