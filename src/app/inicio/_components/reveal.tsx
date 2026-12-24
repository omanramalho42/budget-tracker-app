'use client'

import { useRef, type ReactNode } from 'react'
import {
  motion,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'framer-motion'

/** Entra subindo quando chega à tela. */
export function Reveal({
  children,
  delay = 0,
  className,
}: {
  children: ReactNode
  delay?: number
  className?: string
}) {
  return (
    <motion.div
      initial={{ opacity: 0.2, y: 56, rotate: -1.2 }}
      whileInView={{ opacity: 1, y: 0, rotate: 0 }}
      viewport={{ once: true, margin: '0px 0px -12% 0px' }}
      transition={{ type: 'spring', stiffness: 110, damping: 18, delay }}
      className={className}
    >
      {children}
    </motion.div>
  )
}

/** Anda em outra velocidade que a página. `speed` negativo sobe mais rápido. */
export function Parallax({
  children,
  speed = 60,
  turn = 0,
  className,
}: {
  children: ReactNode
  speed?: number
  turn?: number
  className?: string
}) {
  const box = useRef<HTMLDivElement>(null)
  const reduced = useReducedMotion()
  const { scrollYProgress } = useScroll({
    target: box,
    offset: ['start end', 'end start'],
  })
  const smooth = useSpring(scrollYProgress, { stiffness: 120, damping: 28 })
  const y = useTransform(smooth, (at) => (reduced ? 0 : (at - 0.5) * 2 * speed))
  const rotate = useTransform(smooth, (at) =>
    reduced ? 0 : (at - 0.5) * 2 * turn,
  )
  return (
    <div ref={box} className={className}>
      <motion.div style={{ y, rotate }}>{children}</motion.div>
    </div>
  )
}
