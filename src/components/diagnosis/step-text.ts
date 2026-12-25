import type { Translate } from '@/i18n/types'
import { RECORDS_GOAL, type Answers, type Step } from '@/lib/diagnosis'

/** Valores do diagnóstico são aproximados: sem centavos. */
export const wholeMoney = (locale: string, currency: string) =>
  new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
    minimumFractionDigits: 0,
  })

export function stepText(
  t: Translate<'Diagnosis'>,
  step: Step,
  {
    leak,
    monthly,
    cap,
    money,
  }: {
    leak: Answers['leak']
    monthly: number
    cap: number
    money: Intl.NumberFormat
  },
) {
  switch (step) {
    case 'record':
      return t('step_record', { count: RECORDS_GOAL })
    case 'cap':
      return t('step_cap', {
        category: leak ? t(`leak_${leak}`) : '',
        amount: money.format(cap),
      })
    case 'bill':
      return t('step_bill')
    case 'left':
      return t('step_left', { amount: money.format(monthly) })
    case 'save':
      return t('step_save', { amount: money.format(monthly) })
  }
}
