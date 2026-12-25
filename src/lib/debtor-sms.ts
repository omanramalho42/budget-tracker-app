import 'server-only'
import twilio from 'twilio'

import type { Region } from '@/i18n/config'
import { regionTranslator } from '@/i18n/region'
import { appUrl } from '@/lib/app-url'
import { smsSender } from '@/lib/budget-delivery'
import { sendOnce, type SendMark } from '@/lib/debtor-delivery'
import { smsText } from '@/lib/sms-text'

/** Só celulares do Brasil: o preço muda muito em cada país. */
export const canText = (phone: string) => /^\+55\d{2}9\d{8}$/.test(phone)

type Recipient = {
  to: string
  region: Region
  emailToken: string
  name: string
}

function message(
  key: 'confirm' | 'confirmCall' | 'reminder',
  { to, region, emailToken, name }: Recipient,
) {
  const sms = smsSender()
  if (!sms) throw new Error('Envio de SMS não configurado.')
  const t = regionTranslator(region)
  const body = smsText(
    t(`DebtorSms.${key}`, { name: name || t('DebtorInvite.someoneInText') }),
  )
  return {
    client: twilio(sms.sid, sms.token, { timeout: 8000 }),
    // a operadora pode trocar o remetente, então a resposta SAIR não chegaria:
    // parar, confirmar e avisar que pagou ficam na página do link
    message: {
      ...sms.sender,
      to,
      body: `${body} ${appUrl(`/lembrete/email/${emailToken}`)}`,
    },
  }
}

/** Sem valor nem data: o número ainda pode ser de outra pessoa. */
export async function sendSmsConfirmation(
  recipient: Recipient,
  key: 'confirm' | 'confirmCall',
) {
  const sms = message(key, recipient)
  await sms.client.messages.create(sms.message)
}

/** Envia o lembrete no máximo uma vez, como em `sendOnce`. */
export async function sendDebtorSms(recipient: Recipient, mark: SendMark) {
  const sms = message('reminder', recipient)
  await sendOnce(sms.client, sms.message, mark)
}
