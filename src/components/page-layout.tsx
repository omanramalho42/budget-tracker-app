import React from 'react'

import { cn } from '@/lib/utils'

/**
 * Container padrão das páginas do dashboard. Usa a mesma largura máxima e
 * os mesmos paddings horizontais da Navbar, para que o conteúdo fique
 * alinhado com o header em todas as telas.
 */
export function PageContainer({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      {...props}
      className={cn(
        'mx-auto w-full max-w-screen-2xl space-y-6 px-4 py-6 sm:px-6 lg:px-8',
        className,
      )}
    >
      {children}
    </div>
  )
}

/**
 * Cabeçalho padrão de página: título, descrição opcional e ações à direita.
 */
export function PageHeader({
  title,
  description,
  icon,
  actions,
}: {
  title: React.ReactNode
  description?: React.ReactNode
  icon?: React.ReactNode
  actions?: React.ReactNode
}) {
  return (
    <header className="flex flex-col gap-4 border-b pb-6 lg:flex-row lg:items-center lg:justify-between">
      <div className="min-w-0">
        <h1 className="flex items-center gap-2 break-words text-2xl font-bold sm:text-3xl">
          {icon}
          {title}
        </h1>
        {description && (
          <p className="text-sm text-muted-foreground sm:text-base">
            {description}
          </p>
        )}
      </div>
      {actions && (
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
          {actions}
        </div>
      )}
    </header>
  )
}
