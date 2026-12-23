import { useCallback } from 'react'
import { useTranslations } from 'next-intl'

import { UNCATEGORIZED } from '@/lib/constants'

/**
 * Nome de categoria para mostrar na tela. Só a categoria criada pelo próprio
 * app é traduzida; as outras são texto da pessoa.
 */
export function useCategoryName() {
  const t = useTranslations('CategoryPicker')
  return useCallback(
    (name: string) => (name === UNCATEGORIZED ? t('noCategory') : name),
    [t],
  )
}
