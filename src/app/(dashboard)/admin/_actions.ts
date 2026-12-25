'use server'

import { z } from 'zod'

import { isAdmin } from '@/lib/admin'
import { instagramConfig } from '@/lib/instagram-api'
import { getInstagramSettings, SETTINGS_ID } from '@/lib/instagram-replies'
import { prisma } from '@/lib/prisma'
import { InstagramReplySchema } from '@/schema/admin'

export async function saveInstagramReply(
  input: z.input<typeof InstagramReplySchema>,
) {
  if (!(await isAdmin())) throw new Error('Acesso negado.')
  const values = InstagramReplySchema.parse(input)
  await prisma.instagramReplySettings.upsert({
    where: { id: SETTINGS_ID },
    create: { id: SETTINGS_ID, ...values },
    update: values,
  })
}

export async function setInstagramReplyEnabled(input: boolean) {
  if (!(await isAdmin())) throw new Error('Acesso negado.')
  const enabled = z.boolean().parse(input)
  // desligar funciona sempre, mesmo com a integração fora do ar
  if (enabled && !instagramConfig())
    throw new Error('Integração com o Instagram não configurada.')
  const { keywords, message } = await getInstagramSettings()
  await prisma.instagramReplySettings.upsert({
    where: { id: SETTINGS_ID },
    create: { id: SETTINGS_ID, enabled, keywords, message },
    update: { enabled },
  })
}
