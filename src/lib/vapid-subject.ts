/**
 * Contato que vai no push, no formato que o envio aceita. É comum salvar só o
 * email ou errar o prefixo, como em `malito:`, e isso derrubava todos os avisos.
 */
export function vapidSubject(value: string) {
  const text = value.trim()
  if (/^https:\/\//i.test(text)) return text
  const email = /[^\s:@<>"']+@[^\s:@<>"']+/.exec(text)?.[0]
  return email ? `mailto:${email}` : text
}
