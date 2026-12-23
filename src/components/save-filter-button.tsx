'use client'

import { useTranslations } from 'next-intl'
import React from 'react'
import { BookmarkCheckIcon, BookmarkIcon } from 'lucide-react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'

interface SaveFilterButtonProps {
  isSaved: boolean
  onToggle: () => boolean | null
  disabled?: boolean
}

/** Toggles whether the current date filter is remembered between visits */
function SaveFilterButton({
  isSaved,
  onToggle,
  disabled,
}: SaveFilterButtonProps) {
  const t = useTranslations('SaveFilterButton')
  const handleClick = () => {
    const saved = onToggle()

    if (saved === null) return
    if (saved) {
      toast.success(t('filterSavedItWillBeKept'))
    } else {
      toast.info(t('theFilterWillNoLongerBe'))
    }
  }

  const Icon = isSaved ? BookmarkCheckIcon : BookmarkIcon

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            onClick={handleClick}
            variant="outline"
            disabled={disabled}
            aria-pressed={isSaved}
            className={cn(
              'gap-2',
              isSaved &&
                'border-emerald-500 text-emerald-500 hover:text-emerald-500',
            )}
          >
            <Icon className="h-4 w-4" />
            {isSaved ? t('filterSaved') : t('saveFilter')}
          </Button>
        </TooltipTrigger>
        <TooltipContent>
          {isSaved
            ? t('theSelectedPeriodIsRememberedWhen')
            : t('clickToRememberTheSelectedPeriod')}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
}

export default SaveFilterButton
