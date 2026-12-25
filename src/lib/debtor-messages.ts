// Textos do lembrete por WhatsApp para quem aceitou o convite. Sem 'server-only'
// porque `pnpm whatsapp:templates` usa este arquivo.
import { LANGUAGES, type Language } from '@/i18n/config'
import { twilioContent, type TwilioCredentials } from '@/lib/alert-templates'
import { plain } from '@/lib/lead-gifts'

type Texts = {
  /** Mensagem pronta que a própria pessoa envia para aceitar. */
  request: string
  /**
   * {{1}} é o nome de quem convidou. Sem valor nem palavras de cobrança: a Meta
   * proíbe cobrar dívidas pelo WhatsApp.
   */
  reminder: string
  sample: string
  /** Botão do lembrete, com as mesmas regras de texto. */
  settled: string
  /** {{1}} é o nome de quem convidou. */
  told: string
  alreadyTold: string
  /** Antes dos links, quando a pessoa tem mais de um combinado. */
  choose: string
  accepted: string
  closed: string
  left: string
  help: string
}

export const debtorTexts: Record<Language, Texts> = {
  pt: {
    request: 'Quero receber o lembrete',
    reminder:
      'Olá! Você pediu para ser lembrado do combinado com {{1}}, marcado para hoje. Para não receber mais lembretes, responda SAIR.',
    sample: 'Ana Souza',
    settled: 'Já resolvi',
    told: 'Pronto! Avisamos {{1}} que você já resolveu. A confirmação fica com quem convidou você.',
    alreadyTold: 'Já avisamos quem convidou você. Agora é só aguardar.',
    choose: 'Você tem mais de um combinado. Abra o que já resolveu:',
    accepted:
      'Pronto! Você vai receber um lembrete por aqui no dia combinado. Se resolver antes, responda PAGUEI. Para cancelar, responda SAIR.',
    closed:
      'Este convite não está mais disponível. Nenhum lembrete será enviado.',
    left: 'Pronto! Você não vai mais receber lembretes por aqui.',
    help: 'Este número só envia lembretes que as pessoas pediram. Para não receber mais, responda SAIR.',
  },
  en: {
    request: 'I want to get the reminder',
    reminder:
      'Hello! You asked to be reminded of what you agreed on with {{1}}, set for today. To stop getting reminders, reply STOP.',
    sample: 'Ana Souza',
    settled: 'All settled',
    told: 'Done! We told {{1}} that you have settled it. The person who invited you will confirm.',
    alreadyTold:
      'We already told the person who invited you. Now just wait for them.',
    choose: 'You have more than one agreement. Open the one you settled:',
    accepted:
      'Done! You will get a reminder here on the agreed day. If you settle it earlier, reply PAID. To cancel, reply STOP.',
    closed: 'This invitation is no longer available. No reminder will be sent.',
    left: 'Done! You will not get any more reminders here.',
    help: 'This number only sends reminders that people asked for. To stop getting them, reply STOP.',
  },
  es: {
    request: 'Quiero recibir el recordatorio',
    reminder:
      '¡Hola! Pediste que te recordáramos el acuerdo con {{1}}, previsto para hoy. Para no recibir más recordatorios, responde SALIR.',
    sample: 'Ana Souza',
    settled: 'Ya está resuelto',
    told: '¡Listo! Avisamos a {{1}} de que ya lo resolviste. La confirmación queda en manos de quien te invitó.',
    alreadyTold: 'Ya avisamos a quien te invitó. Ahora solo queda esperar.',
    choose: 'Tienes más de un acuerdo. Abre el que ya resolviste:',
    accepted:
      '¡Listo! Recibirás un recordatorio por aquí el día acordado. Si lo resuelves antes, responde PAGUÉ. Para cancelar, responde SALIR.',
    closed:
      'Esta invitación ya no está disponible. No se enviará ningún recordatorio.',
    left: '¡Listo! Ya no recibirás recordatorios por aquí.',
    help: 'Este número solo envía recordatorios que las personas pidieron. Para no recibir más, responde SALIR.',
  },
}

/** O começo do código do link basta para achar o convite. */
export const requestText = (language: Language, token: string) =>
  `${debtorTexts[language].request} (${token.slice(0, 13)})`

export function parseRequest(text: string | undefined) {
  const [, said, code] =
    /^\s*(.+?)\s*\(([0-9a-f]{8}-[0-9a-f]{4})\)\s*$/i.exec(text ?? '') ?? []
  const language = LANGUAGES.find(
    (item) => debtorTexts[item].request.toLowerCase() === said?.toLowerCase(),
  )
  return language ? { language, code: code.toLowerCase() } : null
}

const PAID = new Set([
  ...LANGUAGES.map((language) => plain(debtorTexts[language].settled)),
  ...['paguei', 'ja paguei', 'pago', 'resolvido'],
  ...['paid', 'i paid', 'already paid', 'settled'],
  ...['pague', 'ya pague', 'pagado', 'resuelto'],
])

/** Toque no botão do lembrete ou resposta curta de quem já pagou. */
export const saysPaid = (text: string | undefined) => PAID.has(plain(text))

/** Mudar o texto exige um modelo novo: suba a versão aqui. */
export const debtorTemplateName = (language: Language) =>
  `budget_tracker_agreed_reminder_v2_${language}`

/** O modelo anterior, sem botão, vale até a Meta aprovar o novo. */
export const debtorTemplateNames = (language: Language) => [
  debtorTemplateName(language),
  `budget_tracker_agreed_reminder_v1_${language}`,
]

export async function createDebtorTemplate(
  credentials: TwilioCredentials,
  language: Language,
) {
  const { reminder, sample, settled } = debtorTexts[language]
  const { sid } = await twilioContent<{ sid: string }>(
    credentials,
    'https://content.twilio.com/v1/Content',
    {
      friendly_name: debtorTemplateName(language),
      language: language === 'pt' ? 'pt_BR' : language,
      // a Meta analisa o modelo com um exemplo no lugar da variável
      variables: { 1: sample },
      types: {
        'twilio/quick-reply': {
          body: reminder,
          actions: [{ title: settled, id: 'settled' }],
        },
      },
    },
  )
  return sid
}

export async function submitDebtorTemplate(
  credentials: TwilioCredentials,
  language: Language,
  sid: string,
) {
  const { status } = await twilioContent<{ status: string }>(
    credentials,
    `https://content.twilio.com/v1/Content/${sid}/ApprovalRequests/whatsapp`,
    { name: debtorTemplateName(language), category: 'UTILITY' },
  )
  return status
}
