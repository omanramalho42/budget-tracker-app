// app/api/pluggy/connect-token/route.ts
import { NextResponse } from 'next/server'
import { auth } from '@clerk/nextjs/server'
import { pluggy } from '@/lib/pluggy'

export async function POST() {
  const { userId } = await auth()
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { accessToken } = await pluggy.createConnectToken(undefined, {
    clientUserId: userId, // ajuda a vincular webhooks ao usuário
  })

  return NextResponse.json({ accessToken })
}