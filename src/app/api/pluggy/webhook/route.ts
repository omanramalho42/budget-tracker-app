// app/api/pluggy/webhook/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { syncItem } from '@/lib/pluggy-sync'

export async function POST(req: NextRequest) {
  // Configure o webhook no dashboard da Pluggy e proteja com um segredo
  // (header customizado ou token na URL) comparando com process.env.PLUGGY_WEBHOOK_SECRET
  if (req.nextUrl.searchParams.get('secret') !== process.env.PLUGGY_WEBHOOK_SECRET) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const body = await req.json()

  if (body.event === 'item/updated' || body.event === 'transactions/created') {
    const conn = await prisma.bankConnection.findUnique({
      where: { pluggyItemId: body.itemId },
    })
    if (conn) await syncItem(conn.userId, body.itemId)
  }

  return NextResponse.json({ ok: true })
}