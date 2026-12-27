'use client'

import { useTranslations } from 'next-intl'
import { useState } from 'react'

import { guideBold, GuideSteps, StepGuide } from '@/components/step-guide'

const steps = [
  { art: 'contato', title: 'guideConnectTitle', text: 'guideConnectText' },
  { art: 'aceitar', title: 'guideAuthorizeTitle', text: 'guideAuthorizeText' },
  { art: 'receber', title: 'guideImportTitle', text: 'guideImportText' },
  { art: 'liberar', title: 'guideRevokeTitle', text: 'guideRevokeText' },
] as const

export function OpenFinanceGuide() {
  const t = useTranslations('OpenFinance')
  const [open, setOpen] = useState(false)

  return (
    <StepGuide title={t('guideTitle')} open={open} onOpenChange={setOpen}>
      <GuideSteps
        className="lg:grid-cols-4"
        steps={steps.map(({ art, title, text }) => ({
          art,
          title: t(title),
          text: t.rich(text, { b: guideBold }),
        }))}
      />
    </StepGuide>
  )
}
