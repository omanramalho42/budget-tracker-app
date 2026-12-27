import {
  unsubscribeEmail,
  validEmailUnsubscribeToken,
} from '@/lib/email-unsubscribe'

const page = (title: string, body: string, form = '') =>
  new Response(
    `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title} · Budget Tracker</title></head><body style="margin:0;background:#0d0b15;color:#fff;font:16px Arial,sans-serif;min-height:100vh;display:grid;place-items:center"><main style="max-width:440px;margin:20px;padding:32px;border:1px solid #3c344b;border-radius:18px;background:#191521"><h1 style="font-size:25px">${title}</h1><p style="line-height:1.6;color:#c8c2d1">${body}</p>${form}<p><a href="/configuracoes" style="color:#ff9345">Preferências de notificações</a></p></main></body></html>`,
    {
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
        'Referrer-Policy': 'no-referrer',
      },
    },
  )

/** Abrir o link não altera preferências: leitores de e-mail seguem links automaticamente. */
export async function GET(request: Request) {
  const token = new URL(request.url).searchParams.get('token') ?? ''
  if (!validEmailUnsubscribeToken(token))
    return page(
      'Link inválido',
      'Abra o link original do e-mail ou altere suas preferências no aplicativo.',
    )
  return page(
    'Cancelar inscrição',
    'Confirme para parar de receber estes e-mails. Você pode reativá-los nas configurações.',
    `<form method="post" action="/api/email/unsubscribe?token=${encodeURIComponent(token)}"><button type="submit" style="border:0;border-radius:10px;background:#ff872e;color:#1b0b00;padding:13px 18px;font-weight:bold;cursor:pointer">Cancelar inscrição</button></form>`,
  )
}

/** List-Unsubscribe-Post permite o cancelamento em um clique no leitor de e-mail. */
export async function POST(request: Request) {
  const token = new URL(request.url).searchParams.get('token') ?? ''
  await unsubscribeEmail(token)
  const body = await request.text().catch(() => '')
  if (body.includes('List-Unsubscribe=One-Click'))
    return new Response(null, { status: 204 })
  return page(
    'Inscrição cancelada',
    'Você não receberá novos e-mails dessa categoria. Os avisos no aplicativo continuam disponíveis.',
  )
}
