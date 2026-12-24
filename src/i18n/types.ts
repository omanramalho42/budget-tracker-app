import type { useTranslations } from 'next-intl'
import type { Messages } from './messages'

declare module 'next-intl' {
  interface AppConfig {
    Messages: Messages
  }
}

/** O `t` de um grupo de mensagens, para funções que não são componentes. */
export type Translate<Namespace extends keyof Messages & string> = ReturnType<
  typeof useTranslations<Namespace>
>
