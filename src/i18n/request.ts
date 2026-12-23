import { getRequestConfig } from 'next-intl/server'

import { toLocale } from './config'
import { MESSAGES } from './messages'
import { getRegion } from './region'

export default getRequestConfig(async () => {
  const region = await getRegion()
  return {
    locale: toLocale(region),
    messages: MESSAGES[region.language],
    timeZone: 'America/Sao_Paulo',
  }
})
