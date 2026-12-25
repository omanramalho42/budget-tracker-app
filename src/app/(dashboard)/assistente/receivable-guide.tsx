'use client'

import { useTranslations } from 'next-intl'
import { useState } from 'react'

import { GuideSteps, guideBold, StepGuide } from '@/components/step-guide'

const CLOSED_KEY = 'receivable-guide-closed'

/** O botão citado em cada passo usa o texto dele, para os dois não divergirem. */
const STEPS = [
  { id: 'add', art: 'cadastrar', button: 'newReceivable' },
  { id: 'invite', art: 'convidar', button: 'invite.invited' },
  { id: 'accept', art: 'aceitar' },
  { id: 'day', art: 'lembrar' },
  { id: 'received', art: 'receber', button: 'received' },
] as const

function wasClosed() {
  try {
    return localStorage.getItem(CLOSED_KEY) !== null
  } catch {
    return false
  }
}

/** Passo a passo de "Me devem": aberto até o primeiro convite ou até fechar. */
export function ReceivableGuide({ invited }: { invited: boolean }) {
  const t = useTranslations('ReceivableGuide')
  const tReminders = useTranslations('Reminders')
  const [open, setOpen] = useState(() => !invited && !wasClosed())
  const toggle = (next: boolean) => {
    setOpen(next)
    try {
      if (next) localStorage.removeItem(CLOSED_KEY)
      else localStorage.setItem(CLOSED_KEY, '1')
    } catch {
      // sem armazenamento, só não lembra a escolha
    }
  }

  return (
    <StepGuide title={t('title')} open={open} onOpenChange={toggle}>
      <GuideSteps
        className="lg:grid-cols-5"
        steps={STEPS.map((step) => ({
          art: step.art,
          title: t(`${step.id}Title`),
          text: t.rich(`${step.id}Text`, {
            b: guideBold,
            button: 'button' in step ? tReminders(step.button) : '',
          }),
        }))}
      />
      <p className="border-t pt-3">
        {t.rich('direct', { b: guideBold, button: tReminders('message') })}
      </p>
    </StepGuide>
  )
}
