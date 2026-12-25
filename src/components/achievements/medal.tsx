import {
  ArrowLeftRight,
  Bell,
  CalendarCheck,
  CalendarClock,
  Camera,
  Flag,
  Flame,
  FolderOpen,
  Gauge,
  Handshake,
  MessageCircle,
  PhoneCall,
  PiggyBank,
  Receipt,
  ScanLine,
  Search,
  ShieldCheck,
  Target,
  TrendingUp,
  type LucideIcon,
} from 'lucide-react'

import type { AchievementGroup } from '@/lib/achievements'
import { cn } from '@/lib/utils'

const LOOKS: Record<AchievementGroup, [LucideIcon, string, string]> = {
  streak: [Flame, '#ff8a3d', '#e0261b'],
  records: [Receipt, '#a78bfa', '#6d28d9'],
  access: [CalendarCheck, '#38bdf8', '#1d4ed8'],
  categories: [FolderOpen, '#2dd4bf', '#0f766e'],
  deposits: [PiggyBank, '#f472b6', '#be185d'],
  goals: [Target, '#fbbf24', '#b45309'],
  blue: [TrendingUp, '#60a5fa', '#1e40af'],
  cap: [ShieldCheck, '#34d399', '#047857'],
  invoices: [ScanLine, '#e879f9', '#a21caf'],
  flows: [ArrowLeftRight, '#4ade80', '#15803d'],
  scans: [Camera, '#22d3ee', '#0e7490'],
  limits: [Gauge, '#fb923c', '#c2410c'],
  searches: [Search, '#facc15', '#a16207'],
  chats: [MessageCircle, '#a78bfa', '#6d28d9'],
  alerts: [Bell, '#fb7185', '#be123c'],
  bills: [CalendarClock, '#38bdf8', '#0369a1'],
  loans: [Handshake, '#2dd4bf', '#0f766e'],
  calls: [PhoneCall, '#e879f9', '#86198f'],
  trail: [Flag, '#fbbf24', '#b45309'],
}

// selo de 12 pontas arredondadas
const SEAL = Array.from({ length: 72 }, (_, index) => {
  const angle = (index / 72) * Math.PI * 2
  const radius = 45 + 3 * Math.cos(angle * 12)
  return `${(50 + radius * Math.sin(angle)).toFixed(1)},${(50 - radius * Math.cos(angle)).toFixed(1)}`
}).join(' ')

export function Medal({
  group,
  locked = false,
  className,
}: {
  group: AchievementGroup
  locked?: boolean
  className?: string
}) {
  const [Icon, light, dark] = LOOKS[group]
  const gradient = `medal-${group}`
  return (
    <span
      aria-hidden
      className={cn(
        'relative grid aspect-square shrink-0 place-items-center',
        className,
      )}
    >
      <svg
        viewBox="0 0 100 100"
        className={cn(
          'col-start-1 row-start-1 size-full',
          locked && 'text-muted',
        )}
      >
        <defs>
          <linearGradient id={gradient} x1="0.2" y1="0" x2="0.8" y2="1">
            <stop offset="0" stopColor={light} />
            <stop offset="1" stopColor={dark} />
          </linearGradient>
        </defs>
        <polygon
          points={SEAL}
          fill={locked ? 'currentColor' : `url(#${gradient})`}
        />
        {!locked && (
          <circle
            cx="50"
            cy="50"
            r="35"
            fill="none"
            stroke="#fff"
            strokeOpacity="0.45"
            strokeWidth="2"
          />
        )}
      </svg>
      <Icon
        className={cn(
          'col-start-1 row-start-1 size-[42%]',
          locked ? 'text-muted-foreground' : 'text-white',
        )}
      />
    </span>
  )
}
