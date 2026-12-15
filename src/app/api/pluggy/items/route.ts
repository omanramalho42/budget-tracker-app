// app/api/pluggy/items/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@clerk/nextjs/server'
import { prisma } from '@/lib/prisma'
import { pluggy } from '@/lib/pluggy'
import { syncItem } from '@/lib/pluggy-sync'

export async function POST(req: NextRequest) {
  const { userId: clerkUserId } = await auth()
  if (!clerkUserId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { itemId } = await req.json()

  const user = await prisma.user.findUnique({ where: { clerkUserId } })
  if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 })

  const item = await pluggy.fetchItem(itemId)

  await prisma.bankConnection.upsert({
    where: { pluggyItemId: itemId },
    update: { status: item.status },
    create: {
      userId: user.id,
      pluggyItemId: itemId,
      connectorName: item.connector.name,
      status: item.status,
    },
  })

  const imported = await syncItem(user.id, itemId)
  return NextResponse.json({ imported })
}