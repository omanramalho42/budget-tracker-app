'use client'

import { useEffect } from 'react'
import { useTheme } from 'next-themes'

export function AccentHydrator({ themeMode, accentColor }: { themeMode: string; accentColor: string }) {
  const { setTheme } = useTheme()
  useEffect(() => {
    document.documentElement.dataset.accent = accentColor
    setTheme(themeMode)
  }, [accentColor, themeMode, setTheme])
  return null
}
