import { createTranslator } from 'next-intl'
import { z } from 'zod'

import type { Language } from '@/i18n/config'
import { MESSAGES } from '@/i18n/messages'
import { formatMoney } from '@/lib/reminders'

export const SOCIAL_NOTICE = 'social:'
/** Quem ainda não preencheu o nome nem o @; o texto diz "Alguém". */
export const NO_NAME = '…'
export const SOCIAL_EVENTS = [
  'friend_request',
  'friend_joined',
  'goal_invite',
  'goal_joined',
  'goal_saved',
  'goal_reached',
  'goal_left',
  'goal_owner',
  'goal_removed',
  'goal_deleted',
  'bill_new',
  'bill_claimed',
  'bill_settled',
  'bill_declined',
  'bill_reopened',
  'bill_reminder',
  'bill_canceled',
  'items_new',
  'items_applied',
  'items_declined',
] as const
export type SocialEvent = (typeof SOCIAL_EVENTS)[number]

/** Guardado em `BudgetNotification.data`. */
export const socialNoticeData = z.object({
  type: z.literal('social'),
  event: z.enum(SOCIAL_EVENTS),
  person: z.string(),
  title: z.string().optional(),
  cents: z.number().optional(),
  currency: z.string().optional(),
  count: z.number().optional(),
  of: z.number().optional(),
})
export type SocialNoticeData = z.infer<typeof socialNoticeData>

export const socialNoticeKey = (event: SocialEvent, ...parts: string[]) =>
  [SOCIAL_NOTICE + event, ...parts].join(':')

/** Os que pedem uma resposta podem ir também por email, para quem o ativou. */
export const goesByEmail = (event: SocialEvent) =>
  event === 'friend_request' ||
  event === 'goal_invite' ||
  event === 'bill_new' ||
  event === 'bill_reminder' ||
  event === 'items_new'

/**
 * Tela que o aviso abre; null nos avisos de outros assuntos. Com o `id` do aviso,
 * a entrada de alguém no cofrinho abre a comemoração.
 */
export function socialNoticeUrl(dedupeKey: string, id?: string) {
  if (!dedupeKey.startsWith(SOCIAL_NOTICE)) return null
  const event = dedupeKey.split(':')[1]
  if (event === 'goal_joined' && id) return `/cofrinho?entrou=${id}`
  return event.startsWith('goal_') && event !== 'goal_invite'
    ? '/cofrinho'
    : '/amigos'
}

/** `push` aparece na tela bloqueada e nunca leva o valor. */
export function socialNoticeText(data: SocialNoticeData, language: Language) {
  const t = createTranslator({
    locale: language,
    messages: MESSAGES[language],
    namespace: 'SocialNotices',
  })
  const { event, person, title = '', cents = 0, currency = 'BRL' } = data
  const { count = 0, of = count } = data
  const amount = formatMoney(cents / 100, currency)
  const values = {
    person: person === NO_NAME ? t('someone') : person,
    title,
    amount,
    count,
    of,
  }
  const hidden =
    event === 'goal_saved' ||
    event === 'bill_new' ||
    event === 'bill_claimed' ||
    event === 'bill_reminder'
      ? (`${event}_push` as const)
      : event
  return {
    title: t(`titles.${event}`),
    message: t(event, values),
    push: t(hidden, values),
  }
}
