'use client'

import { useEffect } from 'react'

export function AccentHydrator() {
  useEffect(() => {
    const saved = localStorage.getItem('budget-accent')
    if (['purple', 'red', 'green', 'blue', 'orange'].includes(saved ?? '')) {
      document.documentElement.dataset.accent = saved ?? 'purple'
    }
  }, [])
  return null
}
