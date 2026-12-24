import 'server-only'
import twilio from 'twilio'
import type { WhatsAppConfig } from '@/lib/twilio-whatsapp'
import {
  chatLanguages,
  languageOptionId,
  languageQuestion,
  languageQuestionAsText,
  normalizeReply,
  type ChatLanguage,
} from './languages'
import { TEXTS, type Texts } from './texts'

// Respostas dos botões (ButtonPayload) que o webhook entende
export const buttonActions = ['confirm', 'flip', 'cancel'] as const
export type ButtonAction = (typeof buttonActions)[number]

// Respostas da oferta de cadastro da empresa, feita depois do gasto confirmado
export const companyActions = ['save_company', 'skip_company'] as const
export type CompanyAction = (typeof companyActions)[number]

type DraftTemplateName =
  | 'confirm_expense'
  | 'confirm_income'
  | 'confirm_statement'
type TemplateName = DraftTemplateName | 'save_company'

// Modelos de botões de resposta rápida (Content API da Twilio). Dentro da
// janela de 24 h da conversa eles não precisam de aprovação da Meta. O texto
// vai inteiro na variável {{1}}; os botões são fixos.
const templates: Record<
  TemplateName,
  {
    env: string
    actions: {
      id: ButtonAction | CompanyAction
      title: keyof Texts['buttons']
    }[]
  }
> = {
  confirm_expense: {
    env: 'TWILIO_CONTENT_SID_CONFIRM_EXPENSE',
    actions: [
      { id: 'confirm', title: 'confirmExpense' },
      { id: 'flip', title: 'isIncome' },
      { id: 'cancel', title: 'cancel' },
    ],
  },
  confirm_income: {
    env: 'TWILIO_CONTENT_SID_CONFIRM_INCOME',
    actions: [
      { id: 'confirm', title: 'confirmIncome' },
      { id: 'flip', title: 'isExpense' },
      { id: 'cancel', title: 'cancel' },
    ],
  },
  confirm_statement: {
    env: 'TWILIO_CONTENT_SID_CONFIRM_STATEMENT',
    actions: [
      { id: 'confirm', title: 'importAll' },
      { id: 'cancel', title: 'cancel' },
    ],
  },
  save_company: {
    env: 'TWILIO_CONTENT_SID_SAVE_COMPANY',
    actions: [
      { id: 'save_company', title: 'saveCompany' },
      { id: 'skip_company', title: 'skipCompany' },
    ],
  },
}

// o português mantém o nome dos modelos que já existem na conta
const friendlyName = (name: TemplateName, chat: ChatLanguage) =>
  `budget_tracker_${name}${chat === 'pt' ? '' : `_${chat}`}_v1`
const languageListName = 'budget_tracker_choose_language_v1'
const contentApi = 'https://content.twilio.com/v1/Content'
const sidCache = new Map<string, string>()

function authHeader(config: WhatsAppConfig) {
  return `Basic ${Buffer.from(`${config.accountSid}:${config.authToken}`).toString('base64')}`
}

/**
 * Content SID do modelo com esse nome: procura na conta e, se não existir,
 * cria. Assim os modelos padrão surgem sozinhos no primeiro uso, sem passo
 * manual no console.
 */
async function findOrCreateContent(
  config: WhatsAppConfig,
  name: string,
  content: { language: string; variables: object; types: object },
) {
  const cached = sidCache.get(name)
  if (cached) return cached

  const headers = { Authorization: authHeader(config) }
  let url: string | null = `${contentApi}?PageSize=100`
  while (url) {
    const page: Response = await fetch(url, { headers, cache: 'no-store' })
    if (!page.ok) throw new Error('Falha ao listar os modelos da Twilio')
    const body = (await page.json()) as {
      contents: { sid: string; friendly_name: string }[]
      meta?: { next_page_url?: string | null }
    }
    const found = body.contents.find((c) => c.friendly_name === name)
    if (found) {
      sidCache.set(name, found.sid)
      return found.sid
    }
    url = body.meta?.next_page_url ?? null
  }

  const created = await fetch(contentApi, {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ friendly_name: name, ...content }),
  })
  if (!created.ok) throw new Error('Falha ao criar o modelo na Twilio')
  const { sid } = (await created.json()) as { sid: string }
  sidCache.set(name, sid)
  return sid
}

/** Modelo dos botões no idioma da conversa. */
function templateSid(
  config: WhatsAppConfig,
  name: TemplateName,
  chat: ChatLanguage,
) {
  // as variáveis de ambiente apontam para os modelos em português
  const fromEnv = chat === 'pt' && process.env[templates[name].env]
  if (fromEnv && /^HX[a-fA-F0-9]{32}$/.test(fromEnv)) return fromEnv
  return findOrCreateContent(config, friendlyName(name, chat), {
    language: chatLanguages.find(({ id }) => id === chat)!.code,
    variables: { '1': 'Resumo do documento' },
    types: {
      'twilio/quick-reply': {
        body: '{{1}}',
        actions: templates[name].actions.map(({ id, title }) => ({
          id,
          title: TEXTS[chat].buttons[title],
        })),
      },
      'twilio/text': { body: '{{1}}' },
    },
  })
}

/** Texto equivalente aos botões, para quando o modelo não puder ser usado. */
export function buttonsAsText(name: TemplateName, t: Texts) {
  // sem números aqui: um "1" poderia confirmar outro documento pendente
  if (name === 'save_company') return t.company.answerInText
  const options = templates[name].actions
    .map((action, index) => `${index + 1}. ${t.buttons[action.title]}`)
    .join('\n')
  return `${t.replyWithNumber}\n${options}`
}

/** Interpreta o botão tocado, ou o texto que o usuário digitou no lugar. */
export function parseReply(
  t: Texts,
  name: DraftTemplateName | null,
  payload: string | undefined,
  text: string | undefined,
): ButtonAction | null {
  if (payload && (buttonActions as readonly string[]).includes(payload))
    return payload as ButtonAction
  const normalized = normalizeReply(text)
  if (!normalized) return null
  if (name && /^\d$/.test(normalized))
    return (
      (templates[name].actions[Number(normalized) - 1]?.id as ButtonAction) ??
      null
    )
  const says = (words: string[]) =>
    words.map(normalizeReply).includes(normalized)
  const typed =
    name &&
    templates[name].actions.find(({ title }) => says([t.buttons[title]]))
  if (typed) return typed.id as ButtonAction
  if (says(t.words.yes)) return 'confirm'
  if (says(t.words.no)) return 'cancel'
  // frases inteiras ("sim, pode registrar") só são lidas em português: nos
  // outros idiomas quem as entende é a IA
  if (t !== TEXTS.pt) return null
  if (
    /^(sim|s|ok|confirm|confirmar|confirma|importar|importar tudo|pode|isso)\b/.test(
      normalized,
    )
  )
    return 'confirm'
  if (/^(nao|n|cancelar|cancela|cancel|descartar)\b/.test(normalized))
    return 'cancel'
  if (name === 'confirm_expense' && /entrada|receita|recebi/.test(normalized))
    return 'flip'
  if (name === 'confirm_income' && /gasto|despesa|paguei/.test(normalized))
    return 'flip'
  return null
}

/**
 * Interpreta a resposta à oferta de cadastro. Com um documento aguardando
 * confirmação, "sim" é sobre ele: aí só valem o botão ou o pedido
 * escrito por inteiro.
 */
export function parseCompanyReply(
  t: Texts,
  payload: string | undefined,
  text: string | undefined,
  hasPendingDraft: boolean,
): CompanyAction | null {
  if (payload)
    return (companyActions as readonly string[]).includes(payload)
      ? (payload as CompanyAction)
      : null
  const normalized = normalizeReply(text)
  const says = (words: string[]) =>
    words.map(normalizeReply).includes(normalized)
  if (says([t.buttons.saveCompany])) return 'save_company'
  if (says([t.buttons.skipCompany])) return 'skip_company'
  if (/^(cadastrar|cadastra|salvar) (a )?empresa$/.test(normalized))
    return 'save_company'
  if (hasPendingDraft) return null
  if (says(t.words.yes) || /^(cadastrar|cadastra|salvar)$/.test(normalized))
    return 'save_company'
  if (says(t.words.no) || normalized === 'nao quero') return 'skip_company'
  return null
}

export function templateFor(
  kind: string,
  direction: string,
): DraftTemplateName {
  if (kind === 'card_statement') return 'confirm_statement'
  return direction === 'income' ? 'confirm_income' : 'confirm_expense'
}

/**
 * Envia o resumo com os botões. Se a Content API falhar, manda o mesmo resumo
 * em texto com as opções numeradas, para a conversa nunca ficar sem resposta.
 */
export async function sendConfirmation(
  config: WhatsAppConfig,
  to: string,
  name: TemplateName,
  summary: string,
  chat: ChatLanguage,
) {
  const client = twilio(config.accountSid, config.authToken)
  try {
    const contentSid = await templateSid(config, name, chat)
    return await client.messages.create({
      from: config.from,
      to,
      contentSid,
      contentVariables: JSON.stringify({ '1': summary.slice(0, 1000) }),
    })
  } catch (error) {
    console.error('Falha ao enviar os botões do WhatsApp', error)
    return client.messages.create({
      from: config.from,
      to,
      body: `${summary}\n\n${buttonsAsText(name, TEXTS[chat])}`,
    })
  }
}

/**
 * Pergunta o idioma com a lista do WhatsApp, ou em texto com as opções
 * numeradas se a lista falhar. `intro` vem antes da pergunta.
 */
export async function sendLanguageQuestion(
  config: WhatsAppConfig,
  to: string,
  intro?: string,
) {
  const client = twilio(config.accountSid, config.authToken)
  const body = [intro, languageQuestion.body].filter(Boolean).join('\n\n')
  try {
    const contentSid = await findOrCreateContent(config, languageListName, {
      language: 'pt_BR',
      variables: { '1': languageQuestion.body },
      types: {
        'twilio/list-picker': {
          body: '{{1}}',
          button: languageQuestion.button,
          items: chatLanguages.map(({ code, name, description }) => ({
            id: languageOptionId(code),
            item: name,
            description,
          })),
        },
        'twilio/text': { body: '{{1}}' },
      },
    })
    await client.messages.create({
      from: config.from,
      to,
      contentSid,
      contentVariables: JSON.stringify({ '1': body }),
    })
  } catch (error) {
    console.error('Falha ao enviar a lista de idiomas do WhatsApp', error)
    await client.messages.create({
      from: config.from,
      to,
      body: languageQuestionAsText(body),
    })
  }
}
