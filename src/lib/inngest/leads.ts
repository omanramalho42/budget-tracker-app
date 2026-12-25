import twilio from 'twilio'
import { DEFAULT_LANGUAGE, isLanguage } from '@/i18n/config'
import { savedRegion } from '@/i18n/region'
import { inngest } from '@/lib/inngest/client'
import { phoneVariants, RESEND_AFTER_MS } from '@/lib/lead-gifts'
import { leadEmail } from '@/lib/lead-messages'
import { listLeadTemplates } from '@/lib/lead-templates'
import { isMailConfigured, mailSender, transporter } from '@/lib/nodemailer'
import { prisma } from '@/lib/prisma'
import { getWhatsAppConfig } from '@/lib/twilio-whatsapp'

const recently = (date: Date | null) =>
  date !== null && Date.now() - date.getTime() < RESEND_AFTER_MS

const findLead = (id: string) =>
  prisma.lead.findFirst({ where: { id, unsubscribedAt: null } })

// Dois envios separados: se um falhar, o outro chega do mesmo jeito.
export const sendLeadEmail = inngest.createFunction(
  {
    id: 'send-lead-email',
    triggers: { event: 'app/lead.joined' },
    concurrency: { limit: 1, key: 'event.data.leadId' },
  },
  async ({ event, step }) =>
    step.run('send-email', async () => {
      const lead = await findLead(event.data.leadId)
      if (!lead || recently(lead.emailSentAt)) return 'skipped'
      if (!isMailConfigured) throw new Error('Envio de email não configurado.')
      await transporter.sendMail({
        from: { name: 'Budget Tracker', address: mailSender },
        to: lead.email,
        ...leadEmail({ ...savedRegion(lead), token: lead.token }),
      })
      await prisma.lead.update({
        where: { id: lead.id },
        data: { emailSentAt: new Date() },
      })
      return 'sent'
    }),
)

export const sendLeadWhatsApp = inngest.createFunction(
  {
    id: 'send-lead-whatsapp',
    triggers: { event: 'app/lead.joined' },
    concurrency: { limit: 1 },
  },
  async ({ event, step }) =>
    step.run('send-whatsapp', async () => {
      const lead = await findLead(event.data.leadId)
      if (!lead) return 'skipped'
      // o número pode ter entrado com outro email
      const repeated = await prisma.lead.findFirst({
        where: {
          phone: { in: phoneVariants(lead.phone) },
          whatsappSentAt: { gt: new Date(Date.now() - RESEND_AFTER_MS) },
        },
        select: { id: true },
      })
      if (repeated) return 'skipped'
      const config = getWhatsAppConfig()
      const templates = await listLeadTemplates(config)
      const template = templates.get(
        isLanguage(lead.language) ? lead.language : DEFAULT_LANGUAGE,
      )
      // sem o modelo aprovado, resta o botão do site, em que a pessoa escreve antes
      if (template?.status !== 'approved') {
        console.warn('Modelo do ebook sem aprovação no WhatsApp', template?.status)
        return 'no-template'
      }
      await twilio(config.accountSid, config.authToken).messages.create({
        from: config.from,
        to: `whatsapp:${lead.phone}`,
        contentSid: template.sid,
      })
      await prisma.lead.update({
        where: { id: lead.id },
        data: { whatsappSentAt: new Date() },
      })
      return 'sent'
    }),
)
