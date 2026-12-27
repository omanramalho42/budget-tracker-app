'use client'

import { useRef } from 'react'
import { X } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { cn } from '@/lib/utils'

/** Lista de produtos em etiquetas. Cada linha digitada ou colada vira uma. */
export function ItemsInput({
  id,
  describedBy,
  invalid,
  items,
  draft,
  onChange,
}: {
  id: string
  describedBy: string
  invalid: boolean
  items: string[]
  /** O texto que ainda não virou etiqueta. */
  draft: string
  onChange: (items: string[], draft: string) => void
}) {
  const t = useTranslations('Purchases')
  const field = useRef<HTMLTextAreaElement>(null)
  return (
    <div
      className={cn(
        'flex min-h-20 cursor-text flex-wrap content-start gap-1.5 rounded-md border border-input p-2 shadow-sm transition-colors focus-within:ring-1 focus-within:ring-ring',
        invalid && 'border-destructive',
      )}
      onClick={(event) => {
        if (event.target === event.currentTarget) field.current?.focus()
      }}
    >
      {items.map((item, index) => (
        <span
          key={index}
          className="flex h-8 max-w-full items-center rounded-md border bg-muted pl-2.5 text-sm"
        >
          <span className="truncate">{item}</span>
          <button
            type="button"
            aria-label={t('removeItem', { item })}
            onClick={() => {
              onChange(
                items.filter((_, other) => other !== index),
                draft,
              )
              field.current?.focus()
            }}
            className="flex h-full w-8 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"
          >
            <X aria-hidden className="size-3.5" />
          </button>
        </span>
      ))}
      <textarea
        ref={field}
        id={id}
        rows={items.length ? 1 : 2}
        value={draft}
        placeholder={items.length ? undefined : t('findPlaceholder')}
        aria-invalid={invalid}
        aria-describedby={describedBy}
        // pelo texto, e não pela tecla: assim vale também para o que é colado
        // e para os teclados de celular, que não informam qual tecla foi
        onChange={({ target }) => {
          const lines = target.value.split('\n')
          const rest = lines.pop() ?? ''
          onChange(
            [...items, ...lines.flatMap((line) => line.trim() || [])],
            rest,
          )
        }}
        onKeyDown={(event) => {
          if (event.key !== 'Backspace' || draft || !items.length) return
          event.preventDefault()
          onChange(items.slice(0, -1), '')
        }}
        className="min-h-8 min-w-20 flex-1 resize-none bg-transparent px-1 py-1 text-base leading-6 outline-none placeholder:text-muted-foreground md:text-sm md:leading-6"
      />
    </div>
  )
}
