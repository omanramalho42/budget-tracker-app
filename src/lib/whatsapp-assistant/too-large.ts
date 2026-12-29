/** Erro do Twilio quando o arquivo recebido passa do limite de 16 MB. */
const TOO_LARGE = '11751'
/** Um aviso atrasado ou repetido responderia a uma conversa que já passou. */
const RECENT_MS = 15 * 60 * 1000

const messageSid = /^(SM|MM)[a-fA-F0-9]{32}$/

/** Mensagem que falhou por causa do tamanho, no aviso de erro do Twilio. */
export function tooLargeMessageSid(payload: string | undefined) {
  try {
    const { error_code: code, resource_sid: sid } = JSON.parse(payload ?? '')
    return String(code) === TOO_LARGE && messageSid.test(sid)
      ? (sid as string)
      : null
  } catch {
    return null
  }
}

/** Só vale responder ao que a pessoa acabou de mandar para o nosso número. */
export function deservesTooLargeReply(
  message: {
    direction: string
    to: string
    dateCreated: Date
  },
  botNumber: string,
  now = Date.now(),
) {
  return (
    message.direction === 'inbound' &&
    message.to === botNumber &&
    now - message.dateCreated.getTime() < RECENT_MS
  )
}
