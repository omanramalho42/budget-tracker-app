import { NextResponse } from 'next/server'

import { blockchainAccount } from '@/services/blockchain/account'
import { blockchainLink } from '@/services/blockchain/link'

/** Leva ao Blockchain Tracker com o convite para ligar as contas. */
export async function GET(request: Request) {
  const account = await blockchainAccount()
  return NextResponse.redirect(
    account
      ? blockchainLink(
          process.env.BLOCKCHAIN_API_URL!,
          process.env.BLOCKCHAIN_API_KEY!,
          account,
        )
      : new URL('/cofrinho', request.url),
  )
}
