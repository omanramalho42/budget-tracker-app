import { useTranslations } from 'next-intl'
import React from 'react'

export default function notFound() {
  const t = useTranslations('AuthNotFound')
  return <div>{t('pageNotFound')}</div>
}
