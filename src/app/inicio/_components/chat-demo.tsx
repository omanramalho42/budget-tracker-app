'use client'

import { motion } from 'framer-motion'
import { useTranslations } from 'next-intl'

import { cn } from '@/lib/utils'

/** Conversa de exemplo: as falas entram uma a uma. */
export function ChatDemo() {
  const t = useTranslations('Landing')
  return (
    <motion.ul
      initial="before"
      whileInView="after"
      viewport={{ once: true, amount: 0.4 }}
      transition={{ staggerChildren: 0.55 }}
      variants={{
        before: {},
        after: { transition: { staggerChildren: 0.55 } },
      }}
      className="space-y-3"
    >
      {(['chatAsk', 'chatAnswer', 'chatAsk2', 'chatAnswer2'] as const).map(
        (line, index) => {
          const mine = index % 2 === 0
          return (
            <motion.li
              key={line}
              variants={{
                before: { opacity: 0.15, scale: 0.8, x: mine ? 60 : -60 },
                after: { opacity: 1, scale: 1, x: 0 },
              }}
              transition={{ type: 'spring', stiffness: 220, damping: 20 }}
              className={cn(
                'w-fit max-w-[85%] rounded-3xl px-5 py-3.5 text-base sm:text-lg',
                mine
                  ? 'ml-auto origin-right rounded-br-md bg-[#ff8a2b] font-semibold text-[#1a0b47]'
                  : 'origin-left rounded-bl-md bg-white text-[#1a0b47]',
              )}
            >
              {t(line)}
            </motion.li>
          )
        },
      )}
    </motion.ul>
  )
}
