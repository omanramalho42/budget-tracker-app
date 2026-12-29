'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { toast } from 'sonner'

import { SetUsername } from '@/app/(dashboard)/_actions/social'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { useSocialAction } from '@/hooks/use-social'
import { usernameSchema } from '@/schema/social'

/** O @ que faz a pessoa aparecer na busca. Escolher é o que a torna visível. */
export function UsernameCard({ username }: { username: string | null }) {
  const t = useTranslations('Social')
  const [value, setValue] = useState(username ?? '')
  const save = useSocialAction(
    (name: string) => SetUsername(name),
    (_, name) =>
      toast.success(t(name.trim() ? 'usernameSaved' : 'usernameRemoved')),
  )
  const parsed = usernameSchema.safeParse(value)
  const invalid = value.trim().length > 2 && !parsed.success
  return (
    <Card
      data-tour="friends-username"
      className="space-y-3 rounded-2xl border-border/70 bg-card/80 p-5"
    >
      <div>
        <h2 className="font-semibold">{t('usernameTitle')}</h2>
        <p id="username-hint" className="text-sm text-muted-foreground">
          {t(username ? 'usernameOn' : 'usernameOff')}
        </p>
      </div>
      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          if (parsed.success) save.mutate(value)
        }}
      >
        <div className="relative min-w-0 flex-1">
          <span
            aria-hidden
            className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
          >
            @
          </span>
          <Input
            value={value}
            onChange={(event) =>
              setValue(event.target.value.replace(/^@/, '').toLowerCase())
            }
            aria-label={t('usernameTitle')}
            aria-describedby="username-hint"
            aria-invalid={invalid || undefined}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            maxLength={20}
            placeholder={t('usernamePlaceholder')}
            className="h-11 pl-8"
          />
        </div>
        <Button
          type="submit"
          className="h-11"
          disabled={
            !parsed.success || parsed.data === username || save.isPending
          }
        >
          {t('save')}
        </Button>
      </form>
      {invalid && (
        <p role="alert" className="text-sm text-rose-500">
          {t('usernameRules')}
        </p>
      )}
      {username && (
        <Button
          type="button"
          variant="ghost"
          className="h-11 px-2 text-muted-foreground"
          disabled={save.isPending}
          onClick={() => save.mutate('')}
        >
          {t('usernameRemove')}
        </Button>
      )}
    </Card>
  )
}
