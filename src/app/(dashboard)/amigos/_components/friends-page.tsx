'use client'

import { useState } from 'react'
import { ReceiptText, UserPlus, UsersRound } from 'lucide-react'
import { useTranslations } from 'next-intl'

import SkeletonWrapper from '@/components/skeleton-wrapper'
import { InviteDialog } from '@/components/social/invite-dialog'
import { ReceivedInvites } from '@/components/social/received-invites'
import { GuideSteps, StepGuide } from '@/components/step-guide'
import { Button } from '@/components/ui/button'
import { useSocial } from '@/hooks/use-social'

import { BillDialog } from './bill-dialog'
import { Bills } from './bills'
import { Friends } from './friends'
import { SharedItems } from './shared-items'
import { UsernameCard } from './username-card'

export function FriendsPage({ splitId }: { splitId?: string }) {
  const t = useTranslations('Social')
  const { data, isLoading, isError, refetch } = useSocial()
  // fechado por quem já tem amigos; a pessoa pode abrir quando quiser
  const [guide, setGuide] = useState<boolean>()
  const newcomer = data ? !data.friends.length && !data.bills.length : false

  return (
    <main data-tour="page" className="min-w-0">
      <div className="border-b border-border/60 bg-card/30">
        <div className="mx-auto flex w-full max-w-screen-2xl flex-col gap-4 px-4 py-6 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
          <div>
            <h1 className="flex items-center gap-2 text-2xl font-bold sm:text-3xl">
              <UsersRound aria-hidden className="size-7 text-primary" />
              {t('title')}
            </h1>
            <p className="text-sm text-muted-foreground sm:text-base">
              {t('description')}
            </p>
          </div>
          <div data-tour="friends-actions" className="flex flex-wrap gap-2">
            <InviteDialog
              trigger={
                <Button variant="outline" className="min-h-11 flex-1 gap-2">
                  <UserPlus aria-hidden className="size-4" />
                  {t('inviteFriend')}
                </Button>
              }
            />
            <BillDialog
              splitId={splitId}
              trigger={
                <Button className="min-h-11 flex-1 gap-2">
                  <ReceiptText aria-hidden className="size-4" />
                  {t('splitBill')}
                </Button>
              }
            />
          </div>
        </div>
      </div>
      <div className="mx-auto flex w-full max-w-screen-2xl flex-col gap-6 px-4 py-7 sm:px-6 lg:px-8">
        <ReceivedInvites />
        {isError && (
          <div role="alert" className="flex flex-wrap items-center gap-3">
            <p>{t('errors.failed')}</p>
            <Button variant="outline" onClick={() => refetch()}>
              {t('tryAgain')}
            </Button>
          </div>
        )}
        <SkeletonWrapper isLoading={isLoading}>
          <div className="space-y-6">
            <StepGuide
              title={t('howItWorks')}
              open={guide ?? newcomer}
              onOpenChange={setGuide}
            >
              <GuideSteps
                className="lg:grid-cols-4"
                steps={[
                  {
                    art: 'convidar',
                    title: t('step1Title'),
                    text: t('step1Text'),
                  },
                  {
                    art: 'aceitar',
                    title: t('step2Title'),
                    text: t('step2Text'),
                  },
                  {
                    art: 'juntos',
                    title: t('step3Title'),
                    text: t('step3Text'),
                  },
                  {
                    art: 'dividir',
                    title: t('step4Title'),
                    text: t('step4Text'),
                  },
                ]}
              />
            </StepGuide>
            {data && (
              <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
                <div className="min-w-0 space-y-8">
                  <SharedItems />
                  <Bills data={data} />
                </div>
                <div className="space-y-6">
                  <UsernameCard
                    key={data.me.username}
                    username={data.me.username}
                  />
                  <Friends data={data} />
                </div>
              </div>
            )}
          </div>
        </SkeletonWrapper>
      </div>
    </main>
  )
}
