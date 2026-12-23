import { NextRequest, NextResponse } from 'next/server'
import { getTranslations } from 'next-intl/server'
import { type Charge, PlanAccessError, refundCredits, spendCredits } from '@/lib/billing-access'
import { featureCredits } from '@/lib/plan-catalog'
import { getNotificationUserId } from '@/lib/notifications'
import OpenAI from 'openai'

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
})

export async function POST(req: NextRequest) {
  const userId = await getNotificationUserId()
  if (!userId) return NextResponse.json({ error: 'Faça login novamente.' }, { status: 401 })
  const formData = await req.formData()
  const file = formData.get('file')
  if (!(file instanceof File) || !/^image\/(jpeg|png|webp)$/.test(file.type) || file.size > 7_500_000) {
    return NextResponse.json({ error: 'Imagem inválida.' }, { status: 400 })
  }
  let charge: Charge | undefined
  try {
    charge = await spendCredits(userId, featureCredits.scan)
  } catch (error) {
    if (error instanceof PlanAccessError) {
      const t = await getTranslations('PlanErrors')
      return NextResponse.json({ error: t(error.reason) }, { status: 402 })
    }
    throw error
  }

  const bytes = await file.arrayBuffer()
  const base64 = Buffer.from(bytes).toString('base64')

  const response = await openai.chat.completions.create({
    model: 'gpt-4o-mini',
    messages: [
      {
        role: 'system',
        content: `
          Você é um extrator de dados de recibos.
          Retorne apenas JSON no formato:

        {
          "description": "",
          "amount": number,
          "date": "YYYY-MM-DD",
          "merchant": ""
        }
        `,
      },
      {
        role: 'user',
        content: [
          {
            type: 'text',
            text: 'Extraia os dados deste recibo',
          },
          {
            type: 'image_url',
            image_url: {
              url: `data:${file.type};base64,${base64}`,
            },
          },
        ],
      },
    ],
  }).catch(async (error) => {
    await refundCredits(charge)
    throw error
  })

  let text = response.choices[0].message.content || '{}'

  // remove ```json ``` e lixo
  text = text
    .replace(/```json/g, '')
    .replace(/```/g, '')
    .trim()

  try {
    const parsed = JSON.parse(text)
    
    return NextResponse.json(parsed)
  } catch (err) {
    await refundCredits(charge)
    return NextResponse.json({ error: 'Erro ao parsear resposta' })
  }
}