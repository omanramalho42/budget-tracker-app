import { useTranslations } from 'next-intl'

/** Nome do botão de fechar para leitores de tela. */
export function CloseLabel() {
  const t = useTranslations('Common')
  return <span className="sr-only">{t('close')}</span>
}
