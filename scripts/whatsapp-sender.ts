// Cadastra no WhatsApp um número comprado na Twilio, sem o login do Facebook, e
// aponta as respostas dele para o app. Usa a conta do WhatsApp do remetente que
// já existe. Sem --enviar, só mostra a situação dos remetentes.
//   pnpm whatsapp:numero
//   pnpm whatsapp:numero +12025550123 --enviar
import 'dotenv/config'

const api = `${process.env.TWILIO_MESSAGING_URL || 'https://messaging.twilio.com'}/v2/Channels/Senders`
const site = 'https://www.budget-tracker.com.br'

type Sender = {
  sid: string
  status: string
  sender_id: string
  configuration?: { waba_id?: string | null } | null
  profile?: { name?: string | null } | null
  offline_reasons?: { code?: string; message?: string }[] | null
}

const { TWILIO_ACCOUNT_SID: accountSid, TWILIO_AUTH_TOKEN: authToken } =
  process.env

async function twilio<T>(path: string, body?: object): Promise<T> {
  const response = await fetch(`${api}${path}`, {
    method: body ? 'POST' : 'GET',
    headers: {
      Authorization: `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString('base64')}`,
      ...(body && { 'Content-Type': 'application/json' }),
    },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(30_000),
  })
  const data = await response.json().catch(() => null)
  if (!response.ok)
    throw new Error(
      `A Twilio recusou (HTTP ${response.status}, código ${data?.code ?? 'sem código'}): ${data?.message ?? 'sem detalhes'}`,
    )
  return data as T
}

function show(sender: Sender) {
  console.log(
    `${sender.sender_id}  ${sender.status}  ${sender.profile?.name ?? ''}`,
  )
  for (const { code, message } of sender.offline_reasons ?? [])
    console.log(`  motivo ${code ?? ''}: ${message ?? ''}`)
}

async function main() {
  if (!accountSid || !authToken)
    throw new Error('Defina TWILIO_ACCOUNT_SID e TWILIO_AUTH_TOKEN no .env.')
  const { senders } = await twilio<{ senders: Sender[] }>(
    '?Channel=whatsapp&PageSize=100',
  )
  senders.forEach(show)

  const phone = process.argv.slice(2).find((arg) => !arg.startsWith('--'))
  if (!phone) return
  if (!/^\+[1-9]\d{7,14}$/.test(phone))
    throw new Error('Escreva o número com o código do país, como +12025550123.')
  const id = `whatsapp:${phone}`
  if (senders.some((sender) => sender.sender_id === id)) {
    console.log('\nEsse número já está cadastrado. Nada foi enviado.')
    return
  }
  const current = senders.find(
    (sender) => sender.status === 'ONLINE' && sender.configuration?.waba_id,
  )
  if (!current)
    throw new Error('Nenhum remetente ativo para copiar a conta do WhatsApp.')
  const name = current.profile?.name || 'Budget Tracker'
  const callback = `${site}/api/twilio/lembretes`
  console.log(
    `\nNovo remetente: ${phone}, nome "${name}", respostas em ${callback}`,
  )
  if (!process.argv.includes('--enviar')) {
    console.log('Para cadastrar, repita o comando com --enviar.')
    return
  }

  let sender = await twilio<Sender>('', {
    sender_id: id,
    configuration: {
      waba_id: current.configuration?.waba_id,
      verification_method: 'sms',
    },
    profile: { name },
    webhook: { callback_url: callback, callback_method: 'POST' },
  })
  // a Twilio confirma o SMS da Meta sozinha, e isso leva alguns minutos
  for (let tries = 0; tries < 20 && sender.status !== 'ONLINE'; tries++) {
    console.log(`Situação: ${sender.status}. Aguardando a confirmação...`)
    await new Promise((resolve) =>
      setTimeout(resolve, Number(process.env.SENDER_WAIT_MS) || 15_000),
    )
    sender = await twilio<Sender>(`/${sender.sid}`)
  }
  show(sender)
  if (sender.status !== 'ONLINE')
    console.log(
      'Ainda não ficou ONLINE. Rode de novo sem --enviar para conferir.',
    )
}

main().catch((error: Error) => {
  console.error(error.message)
  process.exitCode = 1
})
