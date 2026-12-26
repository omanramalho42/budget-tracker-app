'use client'

import { useTranslations } from 'next-intl'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { BadgeCheck, TriangleAlert } from 'lucide-react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { describeStatus, isValidCnpj, normalizeCnpj } from '@/lib/cnpj'
import { TransactionType } from '@/lib/types'

import { CreateCategory } from '../_actions/categories'
import {
  AddCompany,
  GetPriceSharing,
  LookupCompany,
} from '../_actions/companies'

const LIMIT_MS = 8_000

/** Falha se demorar: a transação não pode ficar presa à consulta. */
function withLimit<T>(promise: Promise<T>, message: string) {
  let timer: ReturnType<typeof setTimeout>
  const limit = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(new Error(message)), LIMIT_MS)
  })
  return Promise.race([promise, limit]).finally(() => clearTimeout(timer))
}

/**
 * Consulta a empresa assim que o CNPJ fica completo. `filling` indica que o
 * formulário está esperando para se preencher, o que só acontece com quem
 * autorizou compartilhar preços.
 */
export function useCompanyLookup(
  input: string | undefined,
  type: TransactionType,
  open: boolean,
) {
  const t = useTranslations('CompanyLookup')
  const cnpj = normalizeCnpj(input ?? '')
  const complete = cnpj.length === 14
  const valid = complete && isValidCnpj(cnpj)
  const sharing = useQuery({
    queryKey: ['price-sharing'],
    queryFn: () => withLimit(GetPriceSharing(), t('requestTimedOut')),
    enabled: open,
    refetchOnWindowFocus: false,
    retry: false,
  })
  const lookup = useQuery({
    queryKey: ['company-lookup', cnpj, type],
    queryFn: () => withLimit(LookupCompany(cnpj, type), t('requestTimedOut')),
    enabled: open && valid,
    // cada consulta conta na qualidade do painel: não repete à toa
    staleTime: 10 * 60 * 1000,
    refetchOnWindowFocus: false,
    retry: false,
  })
  const found = valid && lookup.data?.result === 'found' ? lookup.data : null
  const known = valid && lookup.data?.result === 'known' ? lookup.data : null
  return {
    cnpj,
    complete,
    valid,
    found,
    known,
    name: found
      ? found.company.name || found.company.legalName
      : (known?.name ?? null),
    suggestion: (found ?? known)?.suggestion ?? null,
    saved: (found ?? known)?.saved ?? false,
    result: lookup.data?.result,
    isError: lookup.isError,
    isLoading: lookup.isLoading,
    sharing: sharing.data === true,
    filling:
      valid &&
      (sharing.isLoading || (sharing.data === true && lookup.isLoading)),
  }
}

/** Situação da empresa na Receita e categoria sugerida, abaixo do CNPJ. */
export default function CompanyLookup({
  lookup,
  type,
  category,
  onCategory,
}: {
  lookup: ReturnType<typeof useCompanyLookup>
  type: TransactionType
  category?: string
  onCategory: (name: string) => void
}) {
  const t = useTranslations('CompanyLookup')
  const tStatus = useTranslations('CompanyStatus')
  const queryClient = useQueryClient()
  const { cnpj, complete, valid, found, known, name, result, sharing } = lookup

  const create = useMutation({
    mutationFn: (suggestion: { name: string; icon: string }) =>
      CreateCategory({ ...suggestion, type, color: '#f97316' }),
    onSuccess: async (_, suggestion) => {
      await queryClient.invalidateQueries({ queryKey: ['categories'] })
      onCategory(suggestion.name)
      // a categoria agora existe: a próxima sugestão não pode criá-la de novo
      await queryClient.invalidateQueries({
        queryKey: ['company-lookup'],
        refetchType: 'none',
      })
    },
    onError: () => toast.error(t('couldntCreateTheCategory')),
  })
  const save = useMutation({
    mutationFn: () => AddCompany(cnpj),
    onSuccess: async (result) => {
      if (!result.ok) {
        toast.error(result.message)
        return
      }
      toast.success(t('added', { name: result.name }))
      queryClient.setQueryData(['company-lookup', cnpj, type], {
        ...found,
        saved: true,
      })
      await queryClient.invalidateQueries({ queryKey: ['companies'] })
    },
    onError: () => toast.error(t('couldntAddTheCompany')),
  })

  if (!complete) return null
  if (!valid || result === 'invalid')
    return (
      <p role="alert" className="text-xs text-destructive">
        {t('invalidCnpjCheckTheNumbersOr')}
      </p>
    )
  if (result === 'disabled') return null
  if (lookup.isLoading)
    return (
      <p role="status" className="text-xs text-muted-foreground">
        {t('lookingUpTheCompany')}
      </p>
    )
  if (known)
    return (
      <div className="flex flex-wrap items-center gap-2" aria-live="polite">
        <p className="text-xs text-muted-foreground">
          {t('youHaveAlreadyUsedThisCnpj')} <strong>{known.name}</strong>.{' '}
          {known.reason === 'not_found'
            ? t('itIsntInTheBrazilianTax')
            : t('theTaxRegistryLookupIsUnavailable')}
        </p>
        {known.suggestion && known.suggestion.name !== category && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => onCategory(known.suggestion!.name)}
          >
            {t('useSuggestion', {
              icon: known.suggestion.icon,
              name: known.suggestion.name,
            })}
          </Button>
        )}
      </div>
    )
  if (result === 'not_found')
    return (
      <p className="text-xs text-muted-foreground">
        {t('noCompanyFoundWithThisCnpj')}
      </p>
    )
  if (lookup.isError || result === 'unavailable')
    return (
      <p className="text-xs text-muted-foreground">
        {t('companyLookupIsUnavailableYouCan')}
      </p>
    )
  if (!found) return null

  const { company, saved, suggestion } = found
  const status = describeStatus(company.status, tStatus)
  const suggested = suggestion && suggestion.name !== category
  return (
    <div className="space-y-2 rounded-lg border p-3 text-sm" aria-live="polite">
      <p className="font-medium">{name}</p>
      <p className="text-xs text-muted-foreground">
        {[
          company.activity,
          [company.city, company.state].filter(Boolean).join(' - '),
          saved
            ? t('inYourCatalog')
            : sharing && t('addedToYourCatalogWhenYou'),
        ]
          .filter(Boolean)
          .join(' · ')}
      </p>
      {status && (
        <p className="flex items-center gap-1.5 text-xs">
          {status.active ? (
            <BadgeCheck className="h-4 w-4 shrink-0 text-emerald-500" />
          ) : (
            <TriangleAlert className="h-4 w-4 shrink-0 text-amber-500" />
          )}
          {status.label}
          {!status.active && t('checkThatTheCnpjIsRight')}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        {suggested && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={create.isPending}
            onClick={() =>
              suggestion.isNew
                ? create.mutate({
                    name: suggestion.name,
                    icon: suggestion.icon,
                  })
                : onCategory(suggestion.name)
            }
          >
            {suggestion.icon}{' '}
            {suggestion.isNew ? t('createCategory') : t('use')}{' '}
            {suggestion.name}
          </Button>
        )}
        {!saved && !sharing && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={save.isPending}
            onClick={() => save.mutate()}
          >
            {t('saveToMyCatalog')}
          </Button>
        )}
      </div>
    </div>
  )
}
