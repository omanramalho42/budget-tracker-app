// Idiomas da conversa no WhatsApp e leitura da resposta sobre o idioma.
// É cálculo puro (sem rede nem banco), para poder ser testado.
import { ALERT_LANGUAGES, type AlertLanguage } from '../alert-languages'

/**
 * Idiomas em que o assistente conversa, na ordem da lista enviada. A lista do
 * WhatsApp aceita no máximo 10 opções, e estes são os 10 mais falados.
 */
export const chatLanguages = [
  { id: 'pt', code: 'pt_BR', name: 'Português', description: 'Portuguese' },
  { id: 'en', code: 'en', name: 'English', description: 'Inglês' },
  { id: 'es', code: 'es', name: 'Español', description: 'Spanish' },
  { id: 'fr', code: 'fr', name: 'Français', description: 'French' },
  { id: 'ar', code: 'ar', name: 'العربية', description: 'Arabic' },
  { id: 'hi', code: 'hi', name: 'हिन्दी', description: 'Hindi' },
  { id: 'bn', code: 'bn', name: 'বাংলা', description: 'Bengali' },
  { id: 'ru', code: 'ru', name: 'Русский', description: 'Russian' },
  { id: 'id', code: 'id', name: 'Bahasa Indonesia', description: 'Indonesian' },
  { id: 'zh', code: 'zh_CN', name: '中文', description: 'Chinese' },
] as const satisfies readonly {
  id: string
  code: AlertLanguage
  name: string
  description: string
}[]

export type ChatLanguage = (typeof chatLanguages)[number]['id']

/** Idioma da conversa para um código salvo. Sem tradução, fala em inglês. */
export function chatLanguageOf(code: AlertLanguage): ChatLanguage {
  const base = code.split('_')[0]
  return chatLanguages.find(({ id }) => id === base)?.id ?? 'en'
}

/** O assistente conversa no idioma, e não só envia avisos nele? */
export const speaks = (code: AlertLanguage) =>
  chatLanguages.some(({ id }) => id === code.split('_')[0])

/** Sem acentos, maiúsculas nem pontuação nas pontas, e com algarismos 0-9. */
export function normalizeReply(value: string | undefined) {
  return (value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x660))
    .replace(/[۰-۹]/g, (digit) => String(digit.charCodeAt(0) - 0x6f0))
    .replace(/[०-९]/g, (digit) => String(digit.charCodeAt(0) - 0x966))
    .replace(/[০-৯]/g, (digit) => String(digit.charCodeAt(0) - 0x9e6))
    .replace(/[’‘]/g, "'")
    .toLowerCase()
    .replace(/^[\s"“”«»¡¿]+|[\s"“”«».,!?。！？،؟।]+$/g, '')
    .replace(/\s+/g, ' ')
}

// ids das opções da lista enviada pela Twilio
export const languageOptionId = (code: AlertLanguage) => `language_${code}`

/** Opção tocada na lista de idiomas. */
export function pickedLanguage(...ids: (string | undefined)[]) {
  return chatLanguages.find(({ code }) => ids.includes(languageOptionId(code)))
    ?.code
}

let names: Map<string, AlertLanguage> | null = null

/** "Deutsch", "alemão", "German" e "alemán" levam ao mesmo código. */
function languageNames() {
  if (names) return names
  names = new Map()
  const add = (name: string | undefined, code: AlertLanguage) => {
    const key = normalizeReply(name)
    if (key && !names!.has(key)) names!.set(key, code)
  }
  for (const { code, name, description } of chatLanguages) {
    add(name, code)
    add(description, code)
  }
  const codes = [...chatLanguages.map(({ code }) => code), ...ALERT_LANGUAGES]
  for (const locale of [null, 'pt', 'en', 'es'])
    for (const code of codes) {
      const tag = code.replace('_', '-')
      const display = new Intl.DisplayNames(locale ?? tag, { type: 'language' })
      add(display.of(tag), code)
      // "português" sozinho é o do Brasil, o primeiro da lista
      add(display.of(tag.split('-')[0]), code)
    }
  return names
}

/** Idioma digitado: o nome dele ou, na resposta à lista, o número da opção. */
export function typedLanguage(
  text: string | undefined,
  { numbers }: { numbers: boolean },
): AlertLanguage | null {
  const reply = normalizeReply(text)
  if (/^\d+$/.test(reply))
    return (numbers && chatLanguages[Number(reply) - 1]?.code) || null
  return languageNames().get(reply) ?? null
}

const languageCommands = new Set(
  [
    'idioma',
    'mudar idioma',
    'trocar idioma',
    'cambiar idioma',
    'língua',
    'language',
    'change language',
    'langue',
    'اللغة',
    'لغة',
    'भाषा',
    'ভাষা',
    'язык',
    'bahasa',
    '语言',
    '語言',
  ].map(normalizeReply),
)

/** Pedido para escolher o idioma de novo. */
export const asksForLanguage = (text: string | undefined) =>
  languageCommands.has(normalizeReply(text))

const greetings = new RegExp(
  '^(?:' +
    [
      'o+i+e?',
      'ola',
      'opa',
      'e ai',
      'bom dia',
      'boa tarde',
      'boa noite',
      'hi+',
      'hello',
      'hey+',
      'hola',
      'buen(?:os|as) (?:dias|tardes|noches)',
      'bonjour',
      'bonsoir',
      'salut',
      'مرحبا',
      'السلام عليكم',
      'नमस्ते',
      'নমস্কার',
      'হ্যালো',
      'привет',
      'здравствуйте',
      'hal+o',
      '你好',
      '您好',
    ]
      .map((greeting) => greeting.normalize('NFD').replace(/[\u0300-\u036f]/g, ''))
      .join('|') +
    ')(?:[\\s,!.]+budge)?$',
)

export const isGreeting = (text: string | undefined) =>
  greetings.test(normalizeReply(text))

/** Palpite pelo código do país, para quem ainda não escolheu nem tem conta. */
export function languageFromNumber(from: string): AlertLanguage {
  const digits = from.replace(/\D/g, '')
  if (/^(55|351|244|258|238|239|245)/.test(digits)) return 'pt_BR'
  if (/^(34|5[1-46-8]|50[2-7]|59[1358])/.test(digits)) return 'es'
  return 'en'
}

/** A primeira resposta da conversa, antes de saber o idioma da pessoa. */
export const languageQuestion = {
  body: [
    '👋 Olá! Eu sou o Budge. Em qual idioma você prefere conversar?',
    'Hi! Which language do you prefer?',
    '¡Hola! ¿Qué idioma prefieres?',
  ].join('\n'),
  // no máximo 20 caracteres
  button: 'Idioma / Language',
}

export const languageQuestionAsText = (body: string) =>
  [
    body,
    '',
    ...chatLanguages.map(({ name }, index) => `${index + 1}. ${name}`),
  ].join('\n')
