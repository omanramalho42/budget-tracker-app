import { getTranslations } from 'next-intl/server'
import { CurrencyComboBox } from '@/components/currency-combo-box'
import { RegionPicker } from '@/components/region-picker'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { currentUser } from '@clerk/nextjs/server'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import React from 'react'

import { WizardAccounts } from './_components/wizard-accounts'

async function page() {
  const t = await getTranslations('WizardPage')
  const user = await currentUser()

  if (!user) {
    redirect('/sign-in?redirect=wizard')
  }

  return (
    <div className="container flex max-w-2xl flex-col items-center justify-between gap-4 px-4 py-6">
      <div>
        <h1 className="text-center text-3xl">
          {t('welcome')}
          <span className="ml-2 font-bold">{user.firstName} 👋</span>
        </h1>
        <h2 className="mt-4 text-center text-base text-muted-foreground">
          {t('letsGetStartedWithYourPersonal')}
        </h2>
        <h3 className="mt-2 text-center text-sm text-muted-foreground">
          {t('youCanChangeTheseSettingsAt')}
        </h3>
      </div>
      <Separator />
      <Card className="w-full">
        <CardHeader>
          <CardTitle>{t('countryTitle')}</CardTitle>
          <CardDescription>{t('countryDescription')}</CardDescription>
        </CardHeader>
        <CardContent>
          <RegionPicker applyDefaults />
        </CardContent>
      </Card>
      <Card className="w-full">
        <CardHeader>
          <CardTitle>{t('currency')}</CardTitle>
          <CardDescription>
            {t('setYourDefaultCurrencyItsUsed')}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <CurrencyComboBox />
        </CardContent>
      </Card>
      <Card className="w-full">
        <CardHeader>
          <CardTitle>
            {t('cards')}{' '}
            <span className="text-sm font-normal text-muted-foreground">
              {t('optional')}
            </span>
          </CardTitle>
          <CardDescription>
            {t('addYourCardsWithTheirLimit')}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <WizardAccounts />
        </CardContent>
      </Card>
      <Separator />
      <Button className="w-full" asChild>
        <Link href="/">{t('imReadyTakeMeToThe')}</Link>
      </Button>
    </div>
  )
}

export default page
