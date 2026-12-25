import twilio from 'twilio'

import { isLanguage } from '@/i18n/config'
import { appUrl } from '@/lib/app-url'
import { debtorTexts } from '@/lib/debtor-messages'
import { answerDebtor, debtorSender } from '@/lib/debtor-whatsapp'
import { prisma } from '@/lib/prisma'
import { whatsappAddress, whatsappReply } from '@/lib/twilio-whatsapp'

export const runtime = 'nodejs'

/** Mensagens recebidas pelo número que só envia lembretes a quem aceitou. */
export async function POST(request: Request) {
  const sender = debtorSender()
  const signature = request.headers.get('x-twilio-signature')
  if (!sender || !signature) return new Response(null, { status: 403 })
  const params = Object.fromEntries(new URLSearchParams(await request.text()))
  if (
    !twilio.validateRequest(
      sender.authToken,
      signature,
      appUrl('/api/twilio/lembretes'),
      params,
    ) ||
    params.AccountSid !== sender.accountSid ||
    params.To !== sender.from
  )
    return new Response(null, { status: 403 })

  const { From: from, Body: body } = params
  if (!whatsappAddress.test(from)) return whatsappReply()
  try {
    const answer = await answerDebtor(from, body)
    if (answer) return whatsappReply(answer)
    const invite = await prisma.reminderInvite.findFirst({
      where: { whatsapp: from },
      select: { language: true },
    })
    return whatsappReply(
      debtorTexts[isLanguage(invite?.language) ? invite.language : 'pt'].help,
    )
  } catch (error) {
    console.error('Falha ao responder no número de lembretes', error)
    return new Response(null, { status: 503 })
  }
}
