// lib/pluggy.ts
import { PluggyClient } from 'pluggy-sdk'

export const pluggy = new PluggyClient({
  clientId: process.env.PLUGGY_CLIENT_ID!,
  clientSecret: process.env.PLUGGY_CLIENT_SECRET!,
})