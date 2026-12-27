import { appUrl } from '@/lib/app-url'

const escape = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (char) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        char
      ]!,
  )

export function newsEmail(
  date: string,
  content: string,
  unsubscribeUrl: string,
) {
  const paragraphs = content
    .split(/\n{2,}/)
    .map(
      (part) =>
        `<p style="margin:0 0 16px;color:#e6e0eb;font-size:15px;line-height:1.65">${escape(part).replace(/\n/g, '<br>')}</p>`,
    )
    .join('')
  const dashboard = appUrl('/')
  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Novidades financeiras · Budget Tracker</title></head><body style="margin:0;background:#0d0b15;color:#fff;font-family:Arial,sans-serif"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;border:1px solid #393145;border-radius:20px;background:#1b1724"><tr><td style="padding:28px;border-bottom:1px solid #393145"><span style="color:#ff943f;font-weight:800">● Budget Tracker</span><h1 style="margin:18px 0 8px;font-size:27px">Novidades financeiras</h1><p style="margin:0;color:#b7b0c1">${escape(date)}</p></td></tr><tr><td style="padding:26px 28px">${paragraphs}<a href="${escape(dashboard)}" style="display:inline-block;border-radius:10px;background:#ff872e;color:#211006;padding:13px 18px;text-decoration:none;font-weight:700">Abrir Budget Tracker</a></td></tr><tr><td style="padding:20px 28px;border-top:1px solid #393145;color:#a9a1b3;font-size:12px;line-height:1.6">Você recebe novidades porque ativou essa opção nas configurações.<br><a href="${escape(unsubscribeUrl)}" style="color:#ffad6d">Cancelar inscrição em novidades</a></td></tr></table></td></tr></table></body></html>`
  return {
    html,
    text: `Novidades financeiras · ${date}\n\n${content}\n\nAbrir Budget Tracker: ${dashboard}\nCancelar inscrição em novidades: ${unsubscribeUrl}`,
  }
}
