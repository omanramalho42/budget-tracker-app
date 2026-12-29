'use client'

import { useEffect, useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Loader2, Search } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { SearchPeople } from '@/app/(dashboard)/_actions/social'
import { Input } from '@/components/ui/input'

import { PersonAvatar } from './person-avatar'

export type FoundPerson = Awaited<ReturnType<typeof SearchPeople>>[number]

/** Busca quem já usa o app, pelo @ ou pelo nome. */
export function PeopleSearch({
  action,
}: {
  action: (person: FoundPerson) => ReactNode
}) {
  const t = useTranslations('Social')
  const [text, setText] = useState('')
  const [query, setQuery] = useState('')
  useEffect(() => {
    const timer = setTimeout(() => setQuery(text.trim()), 350)
    return () => clearTimeout(timer)
  }, [text])
  const ready = query.replace(/^@/, '').length >= 3
  const { data, isFetching, isError } = useQuery({
    queryKey: ['social', 'search', query],
    queryFn: () => SearchPeople(query),
    enabled: ready,
  })
  return (
    <div className="space-y-3">
      <div className="relative">
        <Search
          aria-hidden
          className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder={t('searchPlaceholder')}
          aria-label={t('searchPlaceholder')}
          autoCapitalize="none"
          autoCorrect="off"
          maxLength={60}
          className="h-11 pl-9 pr-9"
        />
        {isFetching && (
          <Loader2
            aria-hidden
            className="absolute right-3 top-3.5 size-4 animate-spin text-muted-foreground"
          />
        )}
      </div>
      <div aria-live="polite">
        {isError ? (
          <p className="text-sm">{t('errors.failed')}</p>
        ) : ready && data?.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t('searchEmpty')}</p>
        ) : null}
      </div>
      {ready && Boolean(data?.length) && (
        <ul className="divide-y rounded-xl border">
          {data!.map((person) => (
            <li
              key={person.id}
              className="flex min-h-14 items-center gap-3 px-3 py-2"
            >
              <PersonAvatar {...person} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{person.name}</p>
                <p className="truncate text-xs text-muted-foreground">
                  @{person.username}
                </p>
              </div>
              {action(person)}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
