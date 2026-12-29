import {
  AudioLines,
  Camera,
  ChartColumn,
  ChartLine,
  CreditCard,
  FileText,
  Heart,
  Languages,
  type LucideIcon,
  MapPin,
  MessageCircle,
  PhoneCall,
  PiggyBank,
  ReceiptText,
  ScanLine,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Sparkles,
  UsersRound,
  Wallet,
} from 'lucide-react'

import type { Messages } from '@/i18n/messages'

type Text = keyof Messages['MonnyChangelog']

export type Release = {
  /** Guardado em quem já viu. Nunca reaproveite um id. */
  id: string
  /** Dia do lançamento, em AAAA-MM-DD. */
  date: string
  changes: { icon: LucideIcon; title: Text; text: Text }[]
}

/**
 * Novidades do sistema, da mais nova para a mais antiga. Uma entrada nova no
 * topo faz o Monny voar de novo para todo mundo.
 */
export const RELEASES: [Release, ...Release[]] = [
  {
    id: '2026-12-29-plano-do-objetivo',
    date: '2026-12-29',
    changes: [
      { icon: Sparkles, title: 'goalPlanTitle', text: 'goalPlanText' },
      { icon: Wallet, title: 'sameAccountTitle', text: 'sameAccountText' },
      { icon: FileText, title: 'pdfTitle', text: 'pdfText' },
    ],
  },
  {
    id: '2026-12-29-scanner-rapido',
    date: '2026-12-29',
    changes: [
      { icon: ScanLine, title: 'quickScanTitle', text: 'quickScanText' },
      { icon: CreditCard, title: 'accountsTitle', text: 'accountsText' },
    ],
  },
  {
    id: '2026-12-28-compras',
    date: '2026-12-28',
    changes: [
      { icon: ShoppingBag, title: 'purchaseTitle', text: 'purchaseText' },
    ],
  },
  {
    id: '2026-12-28-itens',
    date: '2026-12-28',
    changes: [{ icon: Share2, title: 'itemsTitle', text: 'itemsText' }],
  },
  {
    id: '2026-12-28-toque',
    date: '2026-12-28',
    changes: [{ icon: Smartphone, title: 'tapTitle', text: 'tapText' }],
  },
  {
    id: '2026-12-28-amigos',
    date: '2026-12-28',
    changes: [
      { icon: UsersRound, title: 'friendsTitle', text: 'friendsText' },
      { icon: PiggyBank, title: 'togetherTitle', text: 'togetherText' },
      { icon: ReceiptText, title: 'splitTitle', text: 'splitText' },
      { icon: ChartColumn, title: 'chartsTitle', text: 'chartsText' },
    ],
  },
  {
    id: '2026-12-28-desejos',
    date: '2026-12-28',
    changes: [
      { icon: Camera, title: 'photoTitle', text: 'photoText' },
      { icon: Heart, title: 'wishTitle', text: 'wishText' },
      { icon: PhoneCall, title: 'askTitle', text: 'askText' },
      { icon: ShieldCheck, title: 'proofTitle', text: 'proofText' },
      { icon: ChartLine, title: 'quoteTitle', text: 'quoteText' },
    ],
  },
  {
    id: '2026-12-24-natal',
    date: '2026-12-24',
    changes: [
      { icon: CreditCard, title: 'cardsTitle', text: 'cardsText' },
      { icon: AudioLines, title: 'voiceTitle', text: 'voiceText' },
      { icon: MessageCircle, title: 'whatsappTitle', text: 'whatsappText' },
      { icon: MapPin, title: 'mapTitle', text: 'mapText' },
      { icon: Languages, title: 'languagesTitle', text: 'languagesText' },
    ],
  },
]
