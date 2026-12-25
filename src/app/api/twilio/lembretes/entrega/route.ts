import twilio from 'twilio'
import { z } from 'zod'

import { appUrl } from '@/lib/app-url'
import { updateDebtorMessage } from '@/lib/debtor-log'

export const runtime = 'nodejs'

/** A Twilio avisa aqui se o lembrete chegou, foi lido ou falhou. */
export async function POST(request: Request) {
  // o mesmo endereço serve ao WhatsApp e ao SMS, da mesma conta
  const { TWILIO_ACCOUNT_SID: accountSid, TWILIO_AUTH_TOKEN: authToken } =
    process.env
  const signature = request.headers.get('x-twilio-signature')
  const id = z
    .string()
    .uuid()
    .safeParse(new URL(request.url).searchParams.get('id'))
  if (!accountSid || !authToken || !signature || !id.success)
    return new Response(null, { status: 403 })
  const params = Object.fromEntries(new URLSearchParams(await request.text()))
  if (
    !twilio.validateRequest(
      authToken,
      signature,
      appUrl(`/api/twilio/lembretes/entrega?id=${id.data}`),
      params,
    ) ||
    params.AccountSid !== accountSid
  )
    return new Response(null, { status: 403 })
  await updateDebtorMessage(id.data, params.MessageStatus, params.ErrorCode)
  return new Response(null, { status: 204 })
}
