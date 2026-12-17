import { currentUser } from '@clerk/nextjs/server'
import { z } from 'zod'

import {
  describeMailError,
  isMailConfigured,
  mailSender,
  transporter,
} from '@/lib/nodemailer'

// nodemailer precisa do runtime Node; o envio SMTP com anexos pode demorar
export const runtime = 'nodejs'
export const maxDuration = 60

// Limite do que aceitamos para anexar (base64 ocupa ~4/3 do arquivo).
// A Vercel corta o corpo da requisição em 4,5 MB, então ficamos abaixo disso.
const MAX_TOTAL_BASE64 = 4 * 1024 * 1024

const AttachmentSchema = z.object({
  filename: z
    .string()
    .min(1)
    .max(120)
    .regex(/^[\w\-. ]+\.(pdf|csv)$/i, 'Arquivo inválido'),
  contentType: z.enum(['application/pdf', 'text/csv']),
  contentBase64: z.string().min(1),
})

const ExportEmailSchema = z.object({
  to: z.array(z.string().trim().email()).min(1).max(5),
  subject: z.string().trim().min(1).max(150),
  message: z.string().max(2000).optional(),
  attachments: z.array(AttachmentSchema).min(1).max(2),
})

export type ExportEmailPayload = z.infer<typeof ExportEmailSchema>

const escapeHtml = (value: string) =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')

export async function POST(request: Request) {
  const user = await currentUser()
  if (!user) {
    return Response.json({ error: 'Não autenticado' }, { status: 401 })
  }

  const parsed = ExportEmailSchema.safeParse(
    await request.json().catch(() => null),
  )
  if (!parsed.success) {
    return Response.json(
      { error: 'Dados inválidos', issues: parsed.error.flatten() },
      { status: 400 },
    )
  }

  if (!isMailConfigured) {
    console.error(
      '[export/email] NODEMAILER_EMAIL ou NODEMAILER_PASSWORD não configurados',
    )
    return Response.json(
      {
        error:
          'O envio de e-mail não está configurado no servidor (NODEMAILER_EMAIL e NODEMAILER_PASSWORD).',
      },
      { status: 503 },
    )
  }

  const { to, subject, message, attachments } = parsed.data

  const totalSize = attachments.reduce(
    (acc, file) => acc + file.contentBase64.length,
    0,
  )
  if (totalSize > MAX_TOTAL_BASE64) {
    return Response.json(
      {
        error:
          'Os anexos passam do limite de 3 MB. Exporte menos itens ou envie só o CSV.',
      },
      { status: 413 },
    )
  }

  const senderName =
    [user.firstName, user.lastName].filter(Boolean).join(' ') ||
    user.primaryEmailAddress?.emailAddress ||
    'Um usuário'
  const replyTo = user.primaryEmailAddress?.emailAddress

  const messageHtml = message
    ? `<p style="white-space:pre-line">${escapeHtml(message)}</p>`
    : ''

  try {
    await transporter.sendMail({
      from: { name: 'Budget Tracker', address: mailSender },
      to,
      replyTo,
      subject,
      text: `${senderName} compartilhou uma exportação do Budget Tracker com você.${message ? `\n\n${message}` : ''}\n\nOs arquivos estão em anexo.`,
      html: `
        <p><strong>${escapeHtml(senderName)}</strong> compartilhou uma exportação do Budget Tracker com você.</p>
        ${messageHtml}
        <p>Os arquivos estão em anexo.</p>
      `,
      attachments: attachments.map((file) => ({
        filename: file.filename,
        content: file.contentBase64,
        encoding: 'base64',
        contentType: file.contentType,
      })),
    })
  } catch (error) {
    console.error('[export/email] falha ao enviar', error)
    return Response.json({ error: describeMailError(error) }, { status: 502 })
  }

  return Response.json({ ok: true })
}
