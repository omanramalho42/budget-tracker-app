const ORDER = ['sending', 'sent', 'delivered', 'read']

/**
 * Para onde a mensagem vai com um aviso da Twilio, e de quais situações: um
 * "enviada" atrasado não apaga um "lida".
 */
export function nextStatuses(twilioStatus: string | undefined) {
  if (twilioStatus === 'failed' || twilioStatus === 'undelivered')
    return { to: 'failed', from: ['sending', 'sent'] }
  const position = ORDER.indexOf(twilioStatus ?? '')
  return position > 0
    ? { to: ORDER[position], from: ORDER.slice(0, position) }
    : null
}
