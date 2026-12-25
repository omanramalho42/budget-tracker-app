import { getTranslations } from 'next-intl/server'

import { cn } from '@/lib/utils'

import { BillItems, MonthsChart, Reminders, SendTabs } from './flow-cards'
import { FlowStage } from './flow-stage'
import { GoalMonny } from './goal-monny'
import styles from './money-flow.module.css'

import { PriceMap } from './price-map'

/** Tudo que entra e sai: o Monny equilibra o mês e cada cartão funciona. */
export async function MoneyFlow() {
  const t = await getTranslations('Landing')
  const intro = (key: 'statement' | 'whatsapp' | 'charts' | 'reminders') => (
    <div>
      <h3>{t(`${key}Title`)}</h3>
      <p>{t(`${key}Text`)}</p>
    </div>
  )
  return (
    <section className="bg-[#f3eeff] px-5 py-20 text-[#1a0b47] sm:px-8 sm:py-28">
      <div className={cn(styles.root, 'mx-auto max-w-6xl')}>
        <h2 className="max-w-[17ch] text-balance text-4xl font-black leading-[1.05] tracking-tight sm:text-5xl">
          {t('featuresTitle')}
        </h2>
        <FlowStage />
        <div className={styles.grid}>
          <article className={cn(styles.card, styles.white, styles.w4)}>
            <div className={cn(styles.split, 'flex-1')}>
              {intro('statement')}
              <BillItems />
            </div>
          </article>
          <article className={cn(styles.card, styles.vio, styles.w2)}>
            {intro('whatsapp')}
            <SendTabs />
          </article>
          <article className={cn(styles.card, styles.ora, styles.w2)}>
            <GoalMonny />
          </article>
          <article
            className={cn(styles.card, styles.dark, styles.w4, styles.mapwrap)}
          >
            <PriceMap />
          </article>
          <article className={cn(styles.card, styles.dark, styles.w4)}>
            <div className={cn(styles.split, 'flex-1')}>
              {intro('charts')}
              <MonthsChart />
            </div>
          </article>
          <article className={cn(styles.card, styles.white, styles.w2)}>
            {intro('reminders')}
            <Reminders />
          </article>
        </div>
        <p className={styles.foot}>{t('flowSample')}</p>
      </div>
    </section>
  )
}
