/** Trocado pelo @ de quem comentou. */
export const USERNAME_TAG = '{usuario}'
/** Limite da Meta para o texto de um direct, em bytes UTF-8. */
export const MAX_MESSAGE_BYTES = 1000
export const MAX_KEYWORDS = 20
/** O maior @ que o Instagram aceita, para o texto caber com qualquer pessoa. */
const LONGEST_USERNAME = 'x'.repeat(30)

export const DEFAULT_KEYWORDS = ['MONNY', 'BUDGE', 'TRACKER', 'QUERO']
export const DEFAULT_MESSAGE = `Oi, @${USERNAME_TAG}! Eu sou o Monny 💜 Vi seu comentário e vim correndo!

No Budget Tracker eu ajudo você a ver para onde vai o seu dinheiro: dá para registrar gastos, escanear notas fiscais e acompanhar tudo em um só lugar.

Vem conhecer: https://www.budget-tracker.com.br

Esta mensagem é automática. Se tiver alguma dúvida, é só responder aqui.`

/** Só letras e números, sem acento e em minúsculas, com um espaço entre as palavras. */
const words = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()

/** "monny, Quero monny" → ["MONNY", "QUERO"] */
export const parseKeywords = (text: string) =>
  Array.from(
    new Set(
      text
        .split(/[,;\n]/)
        .map((keyword) => words(keyword).toUpperCase())
        .filter(Boolean),
    ),
  )

/** A primeira palavra-chave escrita no comentário, como palavra inteira. */
export function findKeyword(comment: string, keywords: string[]) {
  // marcar @budge.tracker não é o mesmo que escrever BUDGE
  const text = ` ${words(comment.replace(/@[\w.]+/g, ' '))} `
  return (
    keywords.find((keyword) => text.includes(` ${words(keyword)} `)) ?? null
  )
}

export const personalize = (message: string, username: string) =>
  message.replaceAll(USERNAME_TAG, () => username)

/** Tamanho do direct no pior caso, com o maior @ possível. */
export const messageBytes = (message: string) =>
  new TextEncoder().encode(personalize(message, LONGEST_USERNAME)).length
