// Modelo do WhatsApp com o trailer e os botões do ebook e dos planos, um por
// idioma do app. A Meta só entrega uma primeira mensagem com modelo aprovado.
// Sem 'server-only' porque o comando `pnpm whatsapp:templates` usa este arquivo.
import { LANGUAGES, type Language } from '@/i18n/config'
import {
  listTemplates,
  twilioContent,
  type TwilioCredentials,
} from '@/lib/alert-templates'
import { publicUrl } from '@/lib/app-url'
import { leadFiles, leadTexts } from '@/lib/lead-gifts'

const API = 'https://content.twilio.com/v1/Content'

/** Mudar o texto, o vídeo ou os links exige um modelo novo: suba a versão. */
export const leadTemplateName = (language: Language) =>
  `budget_tracker_ebook_v1_${language}`

export const listLeadTemplates = (credentials: TwilioCredentials) =>
  listTemplates(
    credentials,
    new Map(LANGUAGES.map((language) => [leadTemplateName(language), language])),
  )

export async function createLeadTemplate(
  credentials: TwilioCredentials,
  language: Language,
) {
  const { message, footer, download, plans } = leadTexts[language]
  const { sid } = await twilioContent<{ sid: string }>(credentials, API, {
    friendly_name: leadTemplateName(language),
    language: language === 'pt' ? 'pt_BR' : language,
    types: {
      'whatsapp/card': {
        body: message,
        footer,
        media: [publicUrl(leadFiles.trailer)],
        actions: [
          { type: 'URL', title: download, url: publicUrl(leadFiles.ebook) },
          { type: 'URL', title: plans, url: publicUrl('/planos') },
        ],
      },
    },
  })
  return sid
}

/** Envia o modelo para a aprovação da Meta. */
export async function submitLeadTemplate(
  credentials: TwilioCredentials,
  language: Language,
  sid: string,
) {
  const { status } = await twilioContent<{ status: string }>(
    credentials,
    `${API}/${sid}/ApprovalRequests/whatsapp`,
    { name: leadTemplateName(language), category: 'MARKETING' },
  )
  return status
}
