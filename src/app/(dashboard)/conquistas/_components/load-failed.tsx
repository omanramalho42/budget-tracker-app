import { useTranslations } from 'next-intl'

import { Button } from '@/components/ui/button'

export function LoadFailed({ onRetry }: { onRetry: () => void }) {
  const t = useTranslations('Achievements')
  return (
    <div role="alert" className="flex flex-wrap items-center gap-3 py-4">
      <p>{t('loadFailed')}</p>
      <Button variant="outline" onClick={onRetry}>
        {t('tryAgain')}
      </Button>
    </div>
  )
}
