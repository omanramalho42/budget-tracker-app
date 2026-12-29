import { appUrl } from '@/lib/app-url'
import type { NoticeData } from '@/lib/notices'

const escape = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (char) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        char
      ]!,
  )

type Copy = {
  heading: string
  intro: string
  open: string
  why: string
  stop: string
  due: string
  pay: string
  receive: string
  transactions: string
  total: string
}
const COPY: Record<'pt' | 'en' | 'es', Copy> = {
  pt: {
    heading: 'Seu dia com o Monny',
    intro: 'Um resumo claro para você cuidar do seu dinheiro.',
    open: 'Abrir Budget Tracker',
    why: 'Você recebeu este e-mail porque ativou os avisos por e-mail.',
    stop: 'Cancelar avisos por e-mail',
    due: 'Data',
    pay: 'A pagar',
    receive: 'A receber',
    transactions: 'Despesas',
    total: 'Total',
  },
  en: {
    heading: 'Your day with Monny',
    intro: 'A clear summary to help you manage your money.',
    open: 'Open Budget Tracker',
    why: 'You received this email because you enabled email alerts.',
    stop: 'Unsubscribe from email alerts',
    due: 'Date',
    pay: 'To pay',
    receive: 'To receive',
    transactions: 'Expenses',
    total: 'Total',
  },
  es: {
    heading: 'Tu día con Monny',
    intro: 'Un resumen claro para cuidar tu dinero.',
    open: 'Abrir Budget Tracker',
    why: 'Recibiste este correo porque activaste los avisos por correo.',
    stop: 'Cancelar avisos por correo',
    due: 'Fecha',
    pay: 'Por pagar',
    receive: 'Por recibir',
    transactions: 'Gastos',
    total: 'Total',
  },
}

export function budgetEmail(input: {
  title: string
  message: string
  data: NoticeData | null
  language: string
  unsubscribeUrl: string
}) {
  const lang = input.language.startsWith('pt')
    ? 'pt'
    : input.language.startsWith('es')
      ? 'es'
      : 'en'
  const copy = COPY[lang]
  const currency = (amount: number, code: string) => {
    try {
      return new Intl.NumberFormat(lang, {
        style: 'currency',
        currency: code,
      }).format(amount)
    } catch {
      return `${amount.toFixed(2)} ${code}`
    }
  }
  const rows =
    input.data?.type === 'reminder'
      ? input.data.items
          .map(
            (item) =>
              `<tr><td style="padding:16px;border-bottom:1px solid #35303f"><strong style="color:#fff">${escape(item.title)}</strong><br><span style="font-size:13px;color:#b7b0c1">${item.kind === 'payable' ? copy.pay : copy.receive} · ${copy.due}: ${escape(new Intl.DateTimeFormat(lang, { dateStyle: 'short', timeZone: 'UTC' }).format(new Date(`${item.dueDate}T12:00:00Z`)))}</span></td><td align="right" style="padding:16px;border-bottom:1px solid #35303f;white-space:nowrap;color:${item.kind === 'payable' ? '#fb7185' : '#34d399'};font-weight:700">${escape(currency(item.amount, item.currency))}</td></tr>`,
          )
          .join('')
      : input.data?.type === 'summary'
        ? `<tr><td style="padding:16px;border-bottom:1px solid #35303f;color:#cbc4d2">${escape(copy.transactions)}</td><td align="right" style="padding:16px;border-bottom:1px solid #35303f;color:#fff;font-weight:700">${input.data.count}</td></tr>${input.data.totals.map((item) => `<tr><td style="padding:16px;color:#cbc4d2">${escape(copy.total)}</td><td align="right" style="padding:16px;color:#fff;font-weight:700">${escape(currency(item.amount, item.currency))}</td></tr>`).join('')}`
        : `<tr><td style="padding:18px;color:#e2dce8;line-height:1.6">${escape(input.message)}</td></tr>`
  const url = appUrl(
    input.data?.type === 'reminder'
      ? '/assistente'
      : input.data?.type === 'wish'
        ? '/cofrinho'
        : input.data?.type === 'social'
        ? '/amigos'
        : input.data?.type === 'summary'
        ? '/transactions'
        : '/',
  )
  const html = `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(input.title)}</title></head><body style="margin:0;background:#0d0b15;color:#fff;font-family:Arial,sans-serif"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#1b1724;border:1px solid #393145;border-radius:20px"><tr><td style="padding:26px 28px;border-bottom:1px solid #393145"><span style="color:#ff943f;font-size:15px;font-weight:800">● Budget Tracker</span><h1 style="margin:16px 0 8px;font-size:27px;line-height:1.25;color:#fff">${escape(input.title)}</h1><p style="margin:0;color:#b7b0c1;line-height:1.5">${escape(copy.intro)}</p></td></tr><tr><td style="padding:20px 16px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#24202d;border:1px solid #393145;border-radius:12px">${rows}</table></td></tr><tr><td style="padding:4px 28px 28px"><a href="${escape(url)}" style="display:inline-block;border-radius:10px;background:#ff872e;color:#211006;padding:13px 18px;text-decoration:none;font-weight:700">${escape(copy.open)}</a></td></tr><tr><td style="padding:20px 28px;border-top:1px solid #393145;color:#a9a1b3;font-size:12px;line-height:1.6">${escape(copy.why)}<br><a href="${escape(input.unsubscribeUrl)}" style="color:#ffad6d">${escape(copy.stop)}</a></td></tr></table></td></tr></table></body></html>`
  return {
    html,
    text: `${input.title}\n\n${input.message}\n\n${copy.open}: ${url}\n${copy.stop}: ${input.unsubscribeUrl}`,
  }
}
