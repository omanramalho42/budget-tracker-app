'use server'

import { headers } from 'next/headers'
import { z } from 'zod'

import { getRegion } from '@/i18n/region'
import { parsePhone } from '@/lib/lead-gifts'
import { joinList } from '@/lib/leads'

export type JoinState = {
  status: 'idle' | 'joined'
  error?: 'email' | 'phone' | 'consent' | 'tooMany' | 'failed'
}

const email = z.string().trim().toLowerCase().email().max(254)

export async function joinEbookList(
  _previous: JoinState,
  form: FormData,
): Promise<JoinState> {
  const refuse = (error: JoinState['error']): JoinState => ({
    status: 'idle',
    error,
  })
  // campo escondido que só robôs preenchem
  if (form.get('website')) return { status: 'joined' }
  const address = email.safeParse(form.get('email'))
  if (!address.success) return refuse('email')
  const region = await getRegion()
  const phone = parsePhone(String(form.get('phone') ?? ''), region.country)
  if (!phone) return refuse('phone')
  if (!form.get('consent')) return refuse('consent')
  try {
    const ip = headers().get('x-forwarded-for')?.split(',')[0].trim() ?? ''
    const joined = await joinList({ email: address.data, phone, ip }, region)
    return joined ? { status: 'joined' } : refuse('tooMany')
  } catch (error) {
    console.error('Falha ao entrar na lista do ebook', error)
    return refuse('failed')
  }
}
