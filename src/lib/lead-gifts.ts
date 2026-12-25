// O que recebe quem entra na lista da página pública. Sem 'server-only' porque
// o comando `pnpm whatsapp:templates` também usa este arquivo.
import type { Language } from '@/i18n/config'

/** Para trocar o trailer ou o ebook, basta substituir o arquivo em public/. */
export const leadFiles = {
  ebook: '/lista/10-dicas-de-investimento-com-monny.pdf',
  trailer: '/lista/trailer.mp4',
  trailerPicture: '/lista/trailer.jpg',
  cover: '/lista/capa.webp',
  // nem todo leitor de email abre webp
  coverPicture: '/lista/capa.jpg',
} as const

/** O mesmo contato não recebe tudo de novo antes disso. */
export const RESEND_AFTER_MS = 86_400_000

type LeadTexts = {
  /** Mensagem que o botão do site deixa pronta no WhatsApp. */
  request: string
  message: string
  download: string
  plans: string
  footer: string
  left: string
}

export const leadTexts: Record<Language, LeadTexts> = {
  pt: {
    request: 'Quero meu ebook',
    message:
      'Oi! Aqui é o Monny, do Budget Tracker. Seu ebook "10 dicas de investimento com Monny" está pronto, e o vídeo mostra como eu cuido dos seus gastos.\n\nCrie sua conta e teste o app grátis por 14 dias, sem cadastrar cartão.',
    download: 'Baixar o ebook',
    plans: 'Ver os planos',
    footer: 'Responda SAIR para não receber mais.',
    left: 'Pronto, você saiu da lista e não vai mais receber nossas mensagens.',
  },
  en: {
    request: 'I want my ebook',
    message:
      'Hi! Monny here, from Budget Tracker. Your ebook "10 investment tips with Monny" (in Portuguese) is ready, and the video shows how I look after your spending.\n\nCreate your account and try the app free for 14 days, no card needed.',
    download: 'Download the ebook',
    plans: 'See the plans',
    footer: 'Reply STOP to opt out.',
    left: 'Done, you left the list and will not get our messages anymore.',
  },
  es: {
    request: 'Quiero mi ebook',
    message:
      '¡Hola! Soy Monny, de Budget Tracker. Tu ebook "10 consejos de inversión con Monny" (en portugués) está listo, y el video muestra cómo cuido tus gastos.\n\nCrea tu cuenta y prueba la app gratis por 14 días, sin registrar tarjeta.',
    download: 'Descargar el ebook',
    plans: 'Ver los planes',
    footer: 'Responde SALIR para no recibir más.',
    left: 'Listo, saliste de la lista y no recibirás más nuestros mensajes.',
  },
}

export const plain = (text: string | undefined) =>
  (text ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()

/** Idioma de quem pediu o ebook pelo WhatsApp, ou null se a mensagem é outra. */
export function asksForEbook(text: string | undefined): Language | null {
  const said = plain(text).replace('e book', 'ebook')
  const found = Object.entries(leadTexts).find(
    ([, { request }]) => said === plain(request),
  )
  return found ? (found[0] as Language) : null
}

export const asksToLeave = (text: string | undefined) =>
  ['sair', 'parar', 'stop', 'salir'].includes(plain(text))

/**
 * Telefone em E.164, ou null se não parece um celular. Sem o código do país,
 * só o do Brasil é deduzido.
 */
export function parsePhone(value: string, country: string): string | null {
  const digits = value.replace(/\D/g, '')
  const international = /^\s*(\+|00)/.test(value)
  const full = international
    ? digits.replace(/^00/, '')
    : country === 'BR'
      ? /^55\d{10,11}$/.test(digits)
        ? digits
        : `55${digits.replace(/^0/, '')}`
      : ''
  if (full.startsWith('55'))
    return /^55[1-9]\d9\d{8}$/.test(full) ? `+${full}` : null
  return /^[1-9]\d{7,14}$/.test(full) ? `+${full}` : null
}

/**
 * Celular do Brasil com o nono dígito, que ligação e SMS exigem. O WhatsApp
 * vincula alguns números sem ele. Fixos, que começam de 2 a 5, ficam iguais.
 */
export const dialable = (phone: string) =>
  phone.replace(/^(\+55\d{2})(?=[6-9]\d{7}$)/, '$&9')

/** O WhatsApp informa alguns celulares do Brasil sem o nono dígito. */
export function phoneVariants(phone: string) {
  const brazil = /^\+55(\d{2})9?(\d{8})$/.exec(phone)
  return brazil
    ? [`+55${brazil[1]}9${brazil[2]}`, `+55${brazil[1]}${brazil[2]}`]
    : [phone]
}
