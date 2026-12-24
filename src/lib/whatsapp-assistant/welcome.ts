import 'server-only'
import { trialCredits, trialDays } from '@/lib/plan-catalog'
import { prisma } from '@/lib/prisma'
import type { WhatsAppConfig } from '@/lib/twilio-whatsapp'
import type { Texts } from './texts'

/**
 * Vídeo do Monny com as novidades, enviado uma vez a quem acabou de vincular o
 * número. Devolve null se já foi enviado ou se não há vínculo pelo app.
 */
export async function claimWelcome(
  config: WhatsAppConfig,
  userId: string | null,
  t: Texts,
) {
  if (!userId) return null
  try {
    // a condição no UPDATE impede que dois webhooks enviem o mesmo vídeo
    const { count } = await prisma.user.updateMany({
      where: {
        id: userId,
        whatsappLinkedAt: { not: null },
        whatsappWelcomedAt: null,
      },
      data: { whatsappWelcomedAt: new Date() },
    })
    if (!count) return null
  } catch {
    // o vídeo é um extra: sem ele, a resposta principal ainda precisa sair
    console.error('Falha ao preparar o vídeo de boas-vindas do WhatsApp')
    return null
  }
  // o app responde no mesmo endereço em que recebe o webhook
  const url = (path: string) => new URL(path, config.webhookUrl).href
  return {
    url: url('/monny/boas-vindas.mp4'),
    // o emoji fica fora dos textos: o minificador do Next o estraga ao juntar
    // uma lista de frases
    caption: `🎉 ${t.news(trialCredits, trialDays, url('/assistente/conversa'))}`,
  }
}
