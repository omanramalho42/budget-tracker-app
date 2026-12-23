import { motion } from 'framer-motion'

const swing = (degrees: number, walking: boolean) => ({
  animate: { rotate: walking ? [degrees, -degrees, degrees] : 0 },
  transition: walking
    ? { duration: 0.6, repeat: Infinity, ease: 'easeInOut' as const }
    : { duration: 0.2 },
})

/** Boneco da pessoa no mapa. */
export default function Walker({ walking = false }: { walking?: boolean }) {
  return (
    <motion.svg
      viewBox="0 0 32 44"
      className="h-12 w-9 overflow-visible drop-shadow-md"
      fill="none"
      strokeLinecap="round"
      animate={{ y: walking ? [0, -2, 0] : 0 }}
      transition={
        walking
          ? { duration: 0.3, repeat: Infinity, ease: 'easeInOut' }
          : { duration: 0.2 }
      }
      aria-hidden
    >
      {/* contorno branco: separa o boneco de qualquer mapa */}
      {[true, false].map((outline) => {
        const extra = outline ? 4 : 0
        const color = (value: string) => (outline ? '#ffffff' : value)
        return (
          <g key={String(outline)}>
            <motion.path
              d="M14 28 L13 40"
              stroke={color('#1e3a8a')}
              strokeWidth={5 + extra}
              style={{ transformBox: 'fill-box', originX: '50%', originY: 0 }}
              {...swing(24, walking)}
            />
            <motion.path
              d="M18 28 L19 40"
              stroke={color('#1d4ed8')}
              strokeWidth={5 + extra}
              style={{ transformBox: 'fill-box', originX: '50%', originY: 0 }}
              {...swing(-24, walking)}
            />
            <motion.path
              d="M10 19 L6 27"
              stroke={color('#f2b68b')}
              strokeWidth={4 + extra}
              style={{ transformBox: 'fill-box', originX: '100%', originY: 0 }}
              {...swing(-22, walking)}
            />
            <motion.path
              d="M22 19 L26 27"
              stroke={color('#f2b68b')}
              strokeWidth={4 + extra}
              style={{ transformBox: 'fill-box', originX: 0, originY: 0 }}
              {...swing(22, walking)}
            />
            <rect
              x="10"
              y="16"
              width="12"
              height="14"
              rx="5"
              fill={color('#f59e0b')}
              stroke={color('#f59e0b')}
              strokeWidth={extra}
            />
            <circle
              cx="16"
              cy="9"
              r="7"
              fill={color('#f2b68b')}
              stroke={color('#f2b68b')}
              strokeWidth={extra}
            />
          </g>
        )
      })}
      <path d="M9 8 A7 7 0 0 1 23 8 Q16 4 9 8 Z" fill="#78350f" />
      <circle cx="13.5" cy="10" r="1" fill="#1f2937" />
      <circle cx="18.5" cy="10" r="1" fill="#1f2937" />
      <path d="M13.5 12.5 Q16 14.5 18.5 12.5" stroke="#1f2937" />
    </motion.svg>
  )
}
