import type { ChatLanguage } from '../languages'
import { ar } from './ar'
import { bn } from './bn'
import { en } from './en'
import { es } from './es'
import { fr } from './fr'
import { hi } from './hi'
import { id } from './id'
import { pt, type Texts } from './pt'
import { ru } from './ru'
import { zh } from './zh'

export type { Texts }

export const TEXTS: Record<ChatLanguage, Texts> = {
  pt,
  en,
  es,
  fr,
  ar,
  hi,
  bn,
  ru,
  id,
  zh,
}
