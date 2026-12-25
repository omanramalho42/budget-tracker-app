import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import test, { mock } from 'node:test'

import { InstagramReplySchema } from '@/schema/admin'

import {
  listComments,
  mediaInsights,
  readComments,
  sendPrivateReply,
  validSignature,
} from './instagram-api'
import {
  askedKeyword,
  DEFAULT_KEYWORDS,
  DEFAULT_MESSAGE,
  DEFAULT_PUBLIC_REPLIES,
  findKeyword,
  parseKeywords,
  personalize,
} from './instagram-text'

test('acha a palavra inteira, com qualquer acento, caixa ou pontuação', () => {
  const find = (text: string) => findKeyword(text, DEFAULT_KEYWORDS)
  assert.equal(find('eu quero!!'), 'QUERO')
  assert.equal(find('Monny💜'), 'MONNY')
  assert.equal(find('#tracker'), 'TRACKER')
  assert.equal(findKeyword('Dá um olá', ['OLA']), 'OLA')
  assert.equal(findKeyword('eu quero  muito', ['QUERO MUITO']), 'QUERO MUITO')
  assert.equal(find('meu budget'), null)
  assert.equal(find('😂😂'), null)
})

test('marcar um perfil não conta como palavra-chave', () => {
  assert.equal(findKeyword('@budge.tracker kkk', DEFAULT_KEYWORDS), null)
  assert.equal(findKeyword('@budge.tracker quero', DEFAULT_KEYWORDS), 'QUERO')
})

test('lê a lista de palavras sem repetir', () => {
  assert.deepEqual(parseKeywords('monny, Quero;MONNY\n , olá'), [
    'MONNY',
    'QUERO',
    'OLA',
  ])
})

test('o texto inicial é válido e leva o @ de quem comentou', () => {
  const values = {
    keywords: DEFAULT_KEYWORDS,
    message: DEFAULT_MESSAGE,
    publicReplies: DEFAULT_PUBLIC_REPLIES,
  }
  assert.ok(InstagramReplySchema.safeParse(values).success)
  assert.match(personalize(DEFAULT_MESSAGE, 'ana.$&'), /^Oi, @ana\.\$&!/)
  // 1000 bytes, e não letras: um emoji ocupa quatro
  const message = '💜'.repeat(251)
  assert.ok(!InstagramReplySchema.safeParse({ ...values, message }).success)
})

test('só aceita o aviso assinado com a chave do app', () => {
  const body = '{"object":"instagram"}'
  const sign = (secret: string) =>
    `sha256=${createHmac('sha256', secret).update(body).digest('hex')}`
  assert.ok(validSignature(body, sign('certa'), 'certa'))
  assert.ok(!validSignature(body, sign('outra'), 'certa'))
  assert.ok(!validSignature(`${body} `, sign('certa'), 'certa'))
  assert.ok(!validSignature(body, null, 'certa'))
})

test('lê os comentários dos outros e ignora o resto', () => {
  const comment = {
    id: 'c1',
    text: 'quero',
    from: { id: 'p1', username: 'ana' },
  }
  const change = (value: unknown, field = 'comments') => ({ field, value })
  const payload = (id: string, ...changes: unknown[]) => ({
    object: 'instagram',
    entry: [{ id, time: 1, changes }],
  })
  assert.deepEqual(
    readComments(
      payload(
        'conta',
        change({ ...comment, media: { id: 'm1' } }),
        change({
          ...comment,
          from: { id: 'conta', username: 'budge.tracker' },
        }),
        change(comment, 'live_comments'),
        change({ id: 'sem-texto' }),
      ),
      'conta',
    ),
    [{ ...comment, media: { id: 'm1' } }],
  )
  assert.deepEqual(readComments(payload('outra', change(comment)), 'conta'), [])
  assert.deepEqual(readComments(null, 'conta'), [])
})

test('separa a recusa definitiva da falha passageira', async () => {
  const send = (status: number, body: unknown) => {
    mock.method(globalThis, 'fetch', async () =>
      Response.json(body, { status }),
    )
    return sendPrivateReply({ accountId: '1', accessToken: 't' }, 'c1', 'oi')
  }
  assert.equal(await send(200, { message_id: 'm' }), null)
  assert.equal(await send(400, { error: { code: 190 } }), '190')
  assert.equal(await send(400, 'texto'), 'HTTP 400')
  await assert.rejects(send(500, {}))
  await assert.rejects(send(400, { error: { code: 613 } }))
  await assert.rejects(send(400, { error: { code: 1, is_transient: true } }))
  mock.restoreAll()
})

test('acha a palavra que a legenda pede', () => {
  assert.equal(askedKeyword('👇 Comente GUIA e receba'), 'GUIA')
  assert.equal(askedKeyword('Gostou? comenta “quero” aqui'), 'QUERO')
  assert.equal(askedKeyword('Comente “QUERO MUITO” e receba'), 'QUERO MUITO')
  assert.equal(askedKeyword('Comente *GUIA* e receba'), 'GUIA')
  assert.equal(askedKeyword('Budget Tracker, seu dinheiro em dia'), null)
})

test('lê só os comentários novos dos outros, página por página', async () => {
  const at = (minute: number) => `2026-12-25T10:${minute}:00+0000`
  const person = { id: 'p1', username: 'ana' }
  const pages: Record<string, unknown> = {
    '': {
      data: [
        { id: 'c4', text: 'quero', timestamp: at(40), from: person },
        {
          id: 'c3',
          text: 'oi',
          timestamp: at(30),
          from: { ...person, id: '1' },
        },
      ],
      paging: { cursors: { after: 'b' } },
    },
    b: {
      data: [
        { id: 'c2', text: 'guia', timestamp: at(20), from: person },
        { id: 'c1', text: 'guia', timestamp: at(10), from: person },
      ],
      paging: { cursors: { after: 'c' } },
    },
  }
  const fetched = mock.method(globalThis, 'fetch', async (url: string) =>
    Response.json(pages[new URL(url).searchParams.get('after') ?? '']),
  )
  const comments = await listComments(
    { accountId: '1', accessToken: 't' },
    'm1',
    new Date('2026-12-25T10:15:00Z'),
  )
  assert.deepEqual(
    comments.map(({ id, media }) => [id, media?.id]),
    [
      ['c4', 'm1'],
      ['c2', 'm1'],
    ],
  )
  // a segunda página já tem comentário antigo: não pede a terceira
  assert.equal(fetched.mock.callCount(), 2)
  mock.restoreAll()
})

test('post sem números não derruba a atualização, mas token vencido sim', async () => {
  const insights = (code: number) => {
    mock.restoreAll()
    mock.method(globalThis, 'fetch', async () =>
      Response.json({ error: { code } }, { status: 400 }),
    )
    return mediaInsights({ accountId: '1', accessToken: 't' }, 'm1')
  }
  assert.deepEqual(await insights(100), {})
  await assert.rejects(insights(190))
  mock.restoreAll()
})
