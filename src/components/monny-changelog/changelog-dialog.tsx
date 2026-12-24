'use client'

import { useFormatter, useTranslations } from 'next-intl'

import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog'

import { RELEASES } from './releases'

export function ChangelogDialog({
  open,
  onOpenChange,
  onClosed,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Devolve o foco a quem abriu. */
  onClosed: () => void
}) {
  const t = useTranslations('MonnyChangelog')
  const format = useFormatter()
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        onCloseAutoFocus={(event) => {
          event.preventDefault()
          onClosed()
        }}
        className="flex max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg flex-col gap-0 overflow-hidden rounded-3xl border-0 bg-[#1a0b47] p-0 font-[family-name:var(--font-geist-sans)] text-white sm:rounded-3xl [&>button:last-child]:right-2 [&>button:last-child]:top-2 [&>button:last-child]:grid [&>button:last-child]:size-11 [&>button:last-child]:place-items-center [&>button:last-child]:text-[#1a0b47] [&>button:last-child]:opacity-100"
      >
        <div className="flex shrink-0 items-end gap-2 overflow-hidden bg-[#ff8a2b] pl-5 pr-12 text-[#1a0b47] sm:pl-7">
          <div className="min-w-0 flex-1 self-center py-6">
            <DialogTitle className="text-balance text-2xl font-black leading-tight sm:text-3xl">
              {t('title')}
            </DialogTitle>
            <DialogDescription className="mt-1 text-base text-[#1a0b47]">
              {t('description')}
            </DialogDescription>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/monny/voo/placa.webp"
            alt=""
            width={820}
            height={751}
            className="-mb-10 mt-4 w-32 shrink-0 self-end sm:w-44"
          />
        </div>
        <div className="min-h-0 overflow-y-auto px-5 py-6 sm:px-7">
          {RELEASES.map(({ id, date, changes }) => (
            <section key={id} className="mb-8 last:mb-0">
              <h3 className="font-bold text-[#ffb869]">
                <time dateTime={date}>
                  {format.dateTime(new Date(`${date}T12:00:00Z`), {
                    dateStyle: 'long',
                    timeZone: 'UTC',
                  })}
                </time>
              </h3>
              <ul className="mt-4 space-y-5">
                {changes.map(({ icon: Icon, title, text }) => (
                  <li key={title} className="flex gap-4">
                    <Icon
                      aria-hidden
                      className="mt-0.5 size-6 shrink-0 text-[#c9b6ff]"
                    />
                    <div>
                      <p className="font-bold">{t(title)}</p>
                      <p className="mt-0.5 leading-relaxed text-violet-100/85">
                        {t(text)}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
        <div className="shrink-0 px-5 pb-5 pt-2 sm:px-7 sm:pb-7">
          <DialogClose className="min-h-12 w-full rounded-2xl bg-white font-bold text-[#1a0b47] transition-colors hover:bg-violet-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
            {t('done')}
          </DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  )
}
