import { Webhook } from 'svix'
import { headers } from 'next/headers'
import { WebhookEvent } from '@clerk/nextjs/server'
import { prisma } from '@/lib/prisma'
import { sendWelcomeForNewUser } from '@/lib/welcome-email'
import { Prisma } from '@prisma/client'

export async function POST(req: Request) {
  const SIGNING_SECRET = process.env.CLERK_WEBHOOK_SIGNING_SECRET

  if (!SIGNING_SECRET) {
    throw new Error('Error: Please add SIGNING_SECRET from Clerk Dashboard to .env or .env.local')
  }
  // Create new Svix instance with secret
  const wh = new Webhook(SIGNING_SECRET)

  // Get headers
  const headerPayload = await headers()
  const svix_id = headerPayload.get('svix-id')
  const svix_timestamp = headerPayload.get('svix-timestamp')
  const svix_signature = headerPayload.get('svix-signature')

  // If there are no headers, error out
  if (!svix_id || !svix_timestamp || !svix_signature) {
    return new Response('Error: Missing Svix headers', {
      status: 400,
    })
  }

  // Svix signs the exact request body; parsing and stringifying it can change the signature.
  const body = await req.text()

  let evt: WebhookEvent

  // Verify payload with headers
  try {
    evt = wh.verify(body, {
      'svix-id': svix_id,
      'svix-timestamp': svix_timestamp,
      'svix-signature': svix_signature,
    }) as WebhookEvent
  } catch (err) {
    console.error('Error: Could not verify webhook:', err)
    return new Response('Error: Verification error', {
      status: 400,
    })
  }

  if(evt.type === 'user.created' || evt.type === 'user.updated') {
    const { id, email_addresses, primary_email_address_id, first_name, last_name, image_url } = evt.data
    try {
      if (!id) return new Response('Missing user ID', { status: 400 })
      const email = email_addresses.find((entry) => entry.id === primary_email_address_id)?.email_address
        ?? email_addresses[0]?.email_address
      if (!email) return new Response('Missing email', { status: 400 })
      let created = false
      try {
        await prisma.user.create({ data: {
          clerkUserId: id,
          email,
          firstName: first_name,
          lastName: last_name,
          imageUrl: image_url,
        } })
        created = true
      } catch (error) {
        if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2002') throw error
        await prisma.user.update({
          where: { clerkUserId: id },
          data: { email, firstName: first_name, lastName: last_name, imageUrl: image_url },
        })
      }
      if (created) await sendWelcomeForNewUser(email, first_name ?? '')
      return Response.json({ created }, { status: created ? 201 : 200 })
    } catch(error) {
      console.error('Error: Failed to store event in the database:', error)
      return new Response('Error: Failed to store event in the database', {
        status: 500,
      });
    }
  }
  return new Response('Webhook received', { status: 200 })
}
