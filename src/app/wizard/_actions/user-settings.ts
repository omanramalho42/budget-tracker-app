'use server'

import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'

import { currentUser } from '@clerk/nextjs/server'

import { prisma } from '@/lib/prisma'
import { syncCurrentUser } from '@/lib/sync-user'

import { COUNTRIES, LOCALE_COOKIE, toLocale } from '@/i18n/config'
import { newUserSettings } from '@/i18n/region'

import {
  UpdateUserCurrencySchema,
  UpdateUserRegionSchema,
  type UpdateUserRegionInput,
} from '@/schema/user-settings'

export async function updateUserCurrency(currency: string) {
  const parsedBody = UpdateUserCurrencySchema.safeParse({
    currency,
  })

  if (!parsedBody.success) throw parsedBody.error

  const user = await currentUser()
  if (!user) {
    redirect('/sign-in?redirect=user-settings')
  }

  // VERIFICAR SE O USUARIO EXISTE NO BD
  const existing = await prisma.user.findUnique({
    where: {
      clerkUserId: user.id,
    },
  });

  const userDb = existing ?? await syncCurrentUser(user)
  //USUARIO EXISTE NO BANCO DE DADOS
  if(userDb) {
    //PROCURAR AS CONFIGURAÇÕES DO USUÁRIO
    let userSettings = await prisma.userSettings.findUnique({
      where: {
        userId: userDb.id,
      },
    })

    
    if (!userSettings) {
      // Create settings if they don't exist
      userSettings = await prisma.userSettings.create({
        data: {
          userId: userDb.id,
          ...newUserSettings(),
          currency,
        },
      })
      return userSettings
     }

    return await prisma.userSettings.update({
      where: {
        userId: userDb.id,
      },
      data: {
        currency,
      },
    })
  } 
  // else {
  //   return await prisma.user.create({
  //     data: {
  //       email: user.emailAddresses[0].emailAddress,
  //       firstName: user.firstName,
  //       lastName: user.lastName,
  //       imageUrl: user.imageUrl,
  //       clerkUserId: user.id,
  //       settings: {
  //         create: {
  //           currency,
  //         },
  //       },
  //     }
  //   })
  // }
  
  throw new Error('User not found in database')
}

/** Salva o país e o idioma do app e, no /wizard, a moeda do país. */
export async function updateUserRegion(input: UpdateUserRegionInput) {
  const { country, language, applyCurrency } =
    UpdateUserRegionSchema.parse(input)

  const user = await currentUser()
  if (!user) {
    redirect('/sign-in?redirect=user-settings')
  }
  const userDb = await prisma.user.findUnique({
    where: { clerkUserId: user.id },
    select: { id: true },
  })
  if (!userDb) throw new Error('User not found in database')

  const currency = COUNTRIES[country].currency
  const settings = await prisma.userSettings.upsert({
    where: { userId: userDb.id },
    create: { userId: userDb.id, country, language, currency },
    update: { country, language, ...(applyCurrency && { currency }) },
  })
  // mantém o idioma na tela de login, onde ainda não há usuário
  cookies().set(LOCALE_COOKIE, toLocale({ country, language }), {
    maxAge: 60 * 60 * 24 * 365,
    path: '/',
    sameSite: 'lax',
  })
  return settings
}
