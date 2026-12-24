'use client'

import type { PointerEvent, ReactNode } from 'react'
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from 'framer-motion'

const spring = { stiffness: 220, damping: 20 }

/** Inclina na direção do mouse. */
export function TiltCard({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) {
  const reduced = useReducedMotion()
  const x = useMotionValue(0)
  const y = useMotionValue(0)
  const rotateX = useSpring(x, spring)
  const rotateY = useSpring(y, spring)
  const move = (event: PointerEvent<HTMLDivElement>) => {
    if (reduced || event.pointerType !== 'mouse') return
    const box = event.currentTarget.getBoundingClientRect()
    y.set(((event.clientX - box.left) / box.width - 0.5) * 10)
    x.set(((event.clientY - box.top) / box.height - 0.5) * -10)
  }
  return (
    <motion.div
      onPointerMove={move}
      onPointerLeave={() => {
        x.set(0)
        y.set(0)
      }}
      style={{ rotateX, rotateY, transformPerspective: 900 }}
      className={className}
    >
      {children}
    </motion.div>
  )
}
