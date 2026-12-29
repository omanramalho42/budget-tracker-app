import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import test from 'node:test'

import { noticeText } from './notices'
import {
  achievementNoticeKey,
  achievementsInNotice,
  callEntriesNoticeKey,
  paidNoticeKey,
  pushNotice,
  pushTtl,
  streakNoticeKey,
} from './push-notices'
import { NO_NAME, socialNoticeKey, socialNoticeText } from './social-notices'

const user = 'e3c3f9a0-5a0a-4a51-9f0e-0a4b8c1f2d11'
const fallback = { title: 'Alerte de budget', body: 'Texte général' }
const streak = streakNoticeKey(user, '2026-12-25', 6)

test('cada tipo de aviso tem texto, tela e arte próprios', () => {
  const keys = [
    streak,
    achievementNoticeKey(user, ['streak_7']),
    `reminders:${user}:2026-12-25`,
    `${user}:2026-12:warning`,
    `${user}:2026-12:limit`,
    `${user}:activated:x:BRL:1000:80`,
  ]
  const notices = keys.map((key) => pushNotice(key, 'pt_BR', fallback))
  assert.deepEqual(
    notices.map(({ url }) => url),
    [
      '/conquistas',
      '/conquistas',
      '/assistente#lembretes',
      '/assistente#meus-assistentes',
      '/assistente#meus-assistentes',
      '/notificacoes',
    ],
  )
  assert.equal(new Set(notices.map(({ icon }) => icon)).size, keys.length)
  for (const { icon, image } of notices)
    for (const file of [icon, image])
      assert.ok(existsSync(`public${file}`), file)
})

test('o aviso de streak diz quantos dias estão em jogo', () => {
  assert.match(pushNotice(streak, 'pt_BR', fallback).body, /6 dias/)
  assert.match(pushNotice(streak, 'es', fallback).body, /6 días/)
  assert.match(pushNotice(streak, 'fr', fallback).body, /6-day/)
})

test('a conquista aparece pelo nome, e várias pela quantidade', () => {
  const one = achievementNoticeKey(user, ['streak_7'])
  assert.deepEqual(achievementsInNotice(one), ['streak_7'])
  assert.match(pushNotice(one, 'pt_BR', fallback).body, /Fogo aceso/)
  const two = achievementNoticeKey(user, ['streak_7', 'blue_1'])
  assert.match(pushNotice(two, 'pt_BR', fallback).title, /2 conquistas/)
})

test('orçamento sem tradução própria mantém o texto do idioma escolhido', () => {
  const { title, body } = pushNotice(`${user}:2026-12:limit`, 'fr', fallback)
  assert.deepEqual({ title, body }, fallback)
})

test('o aviso espera o celular voltar, mas o de sequência vence no fim do dia', () => {
  assert.equal(pushTtl(streak), 5 * 3600)
  assert.equal(pushTtl(`reminders:${user}:2026-12-25`), 24 * 3600)
})

test('quem avisou que pagou aparece no push, sem o valor', () => {
  const { title, text } = noticeText(
    { type: 'paid', title: 'João', amount: 150, currency: 'BRL' },
    'pt_BR',
  )
  const push = pushNotice(paidNoticeKey(user, '2026-12-25'), 'pt_BR', {
    title,
    body: text ?? '',
  })
  assert.equal(push.title, 'Confirme um recebimento')
  assert.match(push.body, /^João avisou que já resolveu o combinado com você/)
  assert.doesNotMatch(push.body, /150/)
  assert.equal(push.url, '/assistente#lembretes')
})

test('os lançamentos da ligação abrem a tela de confirmar, sem valores', () => {
  const push = pushNotice(callEntriesNoticeKey(user, 2), 'pt_BR', fallback)
  assert.match(push.body, /2 lançamentos/)
  assert.equal(push.url, '/assistente#monny-me-liga')
})

test('o aviso de quem entrou no cofrinho abre a comemoração', () => {
  const push = (event: 'goal_joined' | 'goal_saved') =>
    pushNotice(
      socialNoticeKey(event, user, 'convite', 'pessoa'),
      'pt_BR',
      fallback,
      'aviso-1',
    ).url
  assert.equal(push('goal_joined'), '/cofrinho?entrou=aviso-1')
  assert.equal(push('goal_saved'), '/cofrinho')
})

test('quem não tem nome aparece como alguém', () => {
  const { message } = socialNoticeText(
    { type: 'social', event: 'goal_joined', person: NO_NAME, title: 'Rio' },
    'pt',
  )
  assert.match(message, /^Alguém /)
})
