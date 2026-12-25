/** Trocado pelo @ de quem comentou. */
export const USERNAME_TAG = '{usuario}'
/** Limite da Meta para o texto de um direct, em bytes UTF-8. */
export const MAX_MESSAGE_BYTES = 1000
export const MAX_KEYWORDS = 20
/** O maior @ que o Instagram aceita, para o texto caber com qualquer pessoa. */
const LONGEST_USERNAME = 'x'.repeat(30)

export const DEFAULT_KEYWORDS = ['MONNY', 'BUDGE', 'TRACKER', 'QUERO', 'GUIA']
export const DEFAULT_MESSAGE = `Oi, @${USERNAME_TAG}! Eu sou o Monny, do Budget Tracker 💜 Que bom ter você aqui!

Sabe para onde foi seu dinheiro este mês? Descubra agora:

👉 1. FAÇA SEU DIAGNÓSTICO GRÁTIS
Responda o quiz e veja sua nota de 0 a 100:
https://www.budget-tracker.com.br/#diagnostico

No fim, eu mostro o plano para virar o jogo, com 20% de desconto no primeiro pagamento. A oferta dura só 90 minutos!

🎁 2. PEGUE SEU BÔNUS
Ebook grátis com 10 dicas, das dívidas ao primeiro investimento:
https://www.budget-tracker.com.br/#lista

🎬 3. VEJA O APP EM 42 SEGUNDOS
https://www.budget-tracker.com.br/lista/trailer.mp4

Quer começar já? Teste grátis por 14 dias, sem cadastrar cartão. Comece pelo diagnóstico!

Mensagem automática. Ficou com dúvida? É só responder aqui.`

export const MAX_PUBLIC_REPLIES = 20
export const MAX_PUBLIC_REPLY = 300
export const DEFAULT_PUBLIC_REPLIES = [
  'Já enviei no seu direct! 💜 Se não aparecer, olha em Solicitações.',
  'Prontinho, @{usuario}! Está tudo no seu direct 📩',
  'Corre lá no direct que o Monny já deixou para você 🏃',
  'Enviado! 🚀 Confere também a aba Solicitações.',
  'Seu guia acabou de chegar no direct, @{usuario} 🎁',
  'Te mandei agora mesmo no direct! Depois me conta o que achou 💬',
  'Feito! Dá uma olhada nas suas mensagens 👀',
  'Já está no seu direct, @{usuario}! Qualquer dúvida, responde por lá 💜',
]

/** Limites da Meta para a legenda de um post. */
export const MAX_CAPTION = 2200
export const MAX_HASHTAGS = 30
export const countHashtags = (caption: string) =>
  caption.match(/#[\p{L}\p{N}_]+/gu)?.length ?? 0

/** "Comente GUIA e receba" → "GUIA": a palavra que o post pede. */
export function askedKeyword(caption: string) {
  // entre aspas, a palavra-chave pode ter mais de uma palavra
  const [, quoted, word] =
    caption.match(
      /\bcoment[ea]\s+(?:["“”'‘’*]+([\p{L}\p{N}][\p{L}\p{N} ]{0,39})["“”'‘’*]|["“”'‘’*]*([\p{L}\p{N}]+))/iu,
    ) ?? []
  return (quoted ?? word)?.trim().toUpperCase() ?? null
}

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
