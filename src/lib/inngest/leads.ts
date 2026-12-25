import twilio from 'twilio'
import { DEFAULT_LANGUAGE, isLanguage } from '@/i18n/config'
import { savedRegion } from '@/i18n/region'
import { inngest } from '@/lib/inngest/client'
import { RESEND_AFTER_MS } from '@/lib/lead-gifts'
import { leadEmail } from '@/lib/lead-messages'
import { listLeadTemplates } from '@/lib/lead-templates'
import { ebookSentRecently, markEbookSent } from '@/lib/leads'
import { isMailConfigured, mailSender, transporter } from '@/lib/nodemailer'
import { prisma } from '@/lib/prisma'
import { getWhatsAppConfig } from '@/lib/twilio-whatsapp'

const recently = (date: Date | null) =>
  date !== null && Date.now() - date.getTime() < RESEND_AFTER_MS

const findLead = (id: string) =>
  prisma.lead.findFirst({ where: { id, unsubscribedAt: null } })

// Dois envios separados: se um falhar, o outro chega do mesmo jeito. A data é
// gravada em outra etapa: se só ela falhar, a mensagem não sai de novo.
export const sendLeadEmail = inngest.createFunction(
  {
    id: 'send-lead-email',
    triggers: { event: 'app/lead.joined' },
    concurrency: { limit: 1, key: 'event.data.leadId' },
  },
  async ({ event, step }) => {
    const result = await step.run('send-email', async () => {
      const lead = await findLead(event.data.leadId)
      if (!lead || recently(lead.emailSentAt)) return 'skipped'
      if (!isMailConfigured) throw new Error('Envio de email não configurado.')
      await transporter.sendMail({
        from: { name: 'Budget Tracker', address: mailSender },
        to: lead.email,
        ...leadEmail({ ...savedRegion(lead), token: lead.token }),
      })
      return 'sent'
    })
    if (result === 'sent')
      await step.run('save-email-date', async () => {
        await prisma.lead.updateMany({
          where: { id: event.data.leadId },
          data: { emailSentAt: new Date() },
        })
      })
    return result
  },
)

export const sendLeadWhatsApp = inngest.createFunction(
  {
    id: 'send-lead-whatsapp',
    triggers: { event: 'app/lead.joined' },
    concurrency: { limit: 1 },
  },
  async ({ event, step }) => {
    const { result, phone } = await step.run('send-whatsapp', async () => {
      const lead = await findLead(event.data.leadId)
      if (!lead || (await ebookSentRecently(lead.phone)))
        return { result: 'skipped', phone: null }
      const config = getWhatsAppConfig()
      const templates = await listLeadTemplates(config)
      const template = templates.get(
        isLanguage(lead.language) ? lead.language : DEFAULT_LANGUAGE,
      )
      // sem o modelo aprovado, resta o botão do site, em que a pessoa escreve antes
      if (template?.status !== 'approved') {
        console.warn('Modelo do ebook sem aprovação no WhatsApp', template?.status)
        return { result: 'no-template', phone: null }
      }
      await twilio(config.accountSid, config.authToken).messages.create({
        from: config.from,
        to: `whatsapp:${lead.phone}`,
        contentSid: template.sid,
      })
      return { result: 'sent', phone: lead.phone }
    })
    if (phone) await step.run('save-whatsapp-date', () => markEbookSent(phone))
    return result
  },
)
