import { NextResponse } from 'next/server'
import { z } from 'zod'

import { sessionUserId } from '@/lib/assistant/session'
import {
  logMalvoError,
  MALVO_PAGE,
  malvoClient,
  malvoConfig,
} from '@/lib/malvo'
import { prisma } from '@/lib/prisma'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const config = malvoConfig()
  if (!config) return new Response(null, { status: 404 })
  const target = new URL(MALVO_PAGE, config.callbackUrl)
  const params = new URL(request.url).searchParams
  const userId = await sessionUserId()
  if (!userId) return new Response(null, { status: 401 })

  const itemId = z.string().uuid().safeParse(params.get('itemId'))
  if (params.get('status') === 'CLOSED') return NextResponse.redirect(target)
  target.searchParams.set('result', 'connectError')
  if (params.get('status') !== 'SUCCESS' || !itemId.success)
    return NextResponse.redirect(target)

  try {
    const api = await malvoClient()
    const item = await api.item(itemId.data)
    if (item.id !== itemId.data || item.clientUserId !== userId)
      return NextResponse.redirect(target)
    const connection = await prisma.malvoConnection.upsert({
      where: { itemId: item.id },
      update: {},
      create: { itemId: item.id, userId, institution: item.connector?.name },
    })
    if (connection.userId === userId) {
      target.searchParams.delete('result')
      target.searchParams.set('item', item.id)
    }
  } catch (error) {
    logMalvoError(error)
  }
  return NextResponse.redirect(target, {
    headers: { 'Cache-Control': 'no-store' },
  })
}
