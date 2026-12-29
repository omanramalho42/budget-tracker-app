import { createTranslator } from 'next-intl'

import type { Language } from '@/i18n/config'
import { MESSAGES } from '@/i18n/messages'
import { isAchievementKey, type AchievementKey } from '@/lib/achievements'
import type { AlertLanguage } from '@/lib/alert-languages'
import { SOCIAL_NOTICE, socialNoticeUrl } from '@/lib/social-notices'

// O tipo e os dados do aviso vêm da chave que evita repeti-lo, para o push
// poder ser escrito no idioma escolhido para os avisos.
export const STREAK_NOTICE = 'streak:'
export const ACHIEVEMENT_NOTICE = 'achievements:'
const CALL_ENTRIES_NOTICE = 'call-entries:'
const REMINDER_NOTICE = 'reminders:'
const WISH_NOTICE = 'wishes:'
const PAID_NOTICE = `${REMINDER_NOTICE}paid:`

export const streakNoticeKey = (userId: string, day: string, count: number) =>
  `${STREAK_NOTICE}${userId}:${day}:${count}`

/** Quem deve avisou que pagou: no máximo um aviso por dia. */
export const paidNoticeKey = (inviteId: string, day: string) =>
  `${PAID_NOTICE}${inviteId}:${day}`

export const callEntriesNoticeKey = (callId: string, count: number) =>
  `${CALL_ENTRIES_NOTICE}${callId}:${count}`

export const achievementNoticeKey = (userId: string, keys: AchievementKey[]) =>
  `${ACHIEVEMENT_NOTICE}${userId}:${keys.join(',')}`

export const achievementsInNotice = (dedupeKey: string) =>
  (dedupeKey.split(':')[2] ?? '').split(',').filter(isAchievementKey)

const translator = (language: Language) =>
  createTranslator({ locale: language, messages: MESSAGES[language] })

/** Título e texto do aviso de streak, para o push e para o sino. */
export function streakText(language: Language, count: number) {
  const t = translator(language)
  return {
    title: t('PushNotices.streakTitle'),
    message: t('PushNotices.streakText', { count }),
  }
}

/** Lançamentos contados na ligação do dia, à espera da confirmação. */
export function callEntriesText(language: Language, count: number) {
  const t = translator(language)
  return {
    title: t('PushNotices.callEntriesTitle'),
    message: t('PushNotices.callEntriesText', { count }),
  }
}

/** Uma conquista aparece pelo nome; várias, pela quantidade. */
export function achievementText(language: Language, keys: AchievementKey[]) {
  const t = translator(language)
  return {
    title: t('PushNotices.achievementTitle', { count: keys.length }),
    message:
      keys.length === 1
        ? t('PushNotices.achievementText', {
            name: t(`Achievements.${keys[0]}`),
          })
        : t('PushNotices.achievementsText'),
  }
}

/** O aviso de sequência sai às 19h e não serve mais depois que o dia vira. */
export const STREAK_NOTICE_MS = 5 * 60 * 60_000

/** Por quantos segundos o push espera um celular desligado ou sem internet. */
export const pushTtl = (dedupeKey: string) =>
  dedupeKey.startsWith(STREAK_NOTICE) ? STREAK_NOTICE_MS / 1000 : 86_400

/** Arte de cada aviso em public/monny/push, e a tela que ele abre. */
const LOOKS = {
  streak: { art: 'sequencia', url: '/conquistas' },
  achievement: { art: 'conquista', url: '/conquistas' },
  reminder: { art: 'conta', url: '/assistente#lembretes' },
  warning: { art: 'perto', url: '/assistente#meus-assistentes' },
  limit: { art: 'limite', url: '/assistente#meus-assistentes' },
  callEntries: { art: 'geral', url: '/assistente#monny-me-liga' },
  wish: { art: 'geral', url: '/cofrinho#desejos' },
  social: { art: 'geral', url: '/amigos' },
  other: { art: 'geral', url: '/notificacoes' },
} as const
type Kind = keyof typeof LOOKS

function kindOf(dedupeKey: string): Kind {
  if (dedupeKey.startsWith(STREAK_NOTICE)) return 'streak'
  if (dedupeKey.startsWith(ACHIEVEMENT_NOTICE)) return 'achievement'
  if (dedupeKey.startsWith(CALL_ENTRIES_NOTICE)) return 'callEntries'
  if (dedupeKey.startsWith(REMINDER_NOTICE)) return 'reminder'
  if (dedupeKey.startsWith(WISH_NOTICE)) return 'wish'
  if (dedupeKey.startsWith(SOCIAL_NOTICE)) return 'social'
  // orçamento: <id do assistente>:<mês>:<nível>
  const level = dedupeKey.match(/^[0-9a-f-]{36}:\d{4}-\d{2}:(warning|limit)$/)
  return (level?.[1] as 'warning' | 'limit' | undefined) ?? 'other'
}

/**
 * O que o push mostra e abre. Não leva valores, porque aparece na tela
 * bloqueada. `fallback` é o texto geral do aviso no idioma da pessoa. O iPhone
 * mostra só o título e o texto; as imagens aparecem no Android e no computador.
 */
export function pushNotice(
  dedupeKey: string,
  alertLanguage: AlertLanguage,
  fallback: { title: string; body: string },
  id?: string,
) {
  const kind = kindOf(dedupeKey)
  const base = alertLanguage.split('_')[0]
  const own = base === 'pt' || base === 'en' || base === 'es'
  // sem tradução própria, o aviso vai em inglês, como o resumo diário
  const language: Language = own ? base : 'en'
  const t = translator(language)
  let text = fallback
  if (kind === 'streak') {
    const count = Number(dedupeKey.split(':')[3])
    const { title, message } = streakText(language, count)
    text = { title, body: message }
  } else if (kind === 'callEntries') {
    const count = Number(dedupeKey.split(':')[2])
    const { title, message } = callEntriesText(language, count)
    text = { title, body: message }
  } else if (kind === 'achievement') {
    const { title, message } = achievementText(
      language,
      achievementsInNotice(dedupeKey),
    )
    text = { title, body: message }
  } else if (kind === 'reminder' && !dedupeKey.startsWith(PAID_NOTICE))
    text = { title: t('PushNotices.reminderTitle'), body: fallback.body }
  // o texto de orçamento já existe em todos os idiomas dos avisos
  else if ((kind === 'warning' || kind === 'limit') && own)
    text = {
      title: t(`PushNotices.${kind}Title`),
      body: t(`PushNotices.${kind}Text`),
    }
  const { art, url } = LOOKS[kind]
  return {
    ...text,
    url: socialNoticeUrl(dedupeKey, id) ?? url,
    icon: `/monny/push/${art}.png`,
    image: `/monny/push/${art}-grande.jpg`,
  }
}
