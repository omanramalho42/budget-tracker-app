import { useTranslations } from 'next-intl'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'

import {
  GetSocial,
  GetSocialPending,
  type SocialResult,
} from '@/app/(dashboard)/_actions/social'

export const useSocial = () =>
  useQuery({
    queryKey: ['social'],
    queryFn: () => GetSocial(),
    // a outra pessoa também mexe aqui
    refetchInterval: 60_000,
  })

/** Quantos convites e contas esperam uma resposta. */
export const useSocialPending = () =>
  useQuery({
    queryKey: ['social-pending'],
    queryFn: () => GetSocialPending(),
    staleTime: 30_000,
    refetchInterval: 120_000,
  })

/** Ação de amigos e contas: explica o erro e atualiza o que mudou. */
export function useSocialAction<Input, Output>(
  action: (input: Input) => Promise<SocialResult<Output>>,
  onDone?: (data: Output, input: Input) => void,
) {
  const t = useTranslations('Social')
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: Input) => action(input),
    onSuccess: (result, input) => {
      if (result.ok) onDone?.(result.data, input)
      else toast.error(t(`errors.${result.error}`))
      for (const key of ['social', 'social-pending', 'savings-goals'])
        void queryClient.invalidateQueries({ queryKey: [key] })
    },
    onError: () => toast.error(t('errors.failed')),
  })
}
