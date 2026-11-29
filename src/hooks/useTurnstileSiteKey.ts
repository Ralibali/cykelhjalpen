import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/integrations/supabase/client'

export const formServiceUnavailable = 'Formuläret kan inte skickas just nu. Låt fliken vara öppen och försök igen om en stund.'

export function useTurnstileSiteKey() {
  return useQuery({
    queryKey: ['turnstile-site-key'],
    queryFn: async ({ signal }) => {
      const { data, error } = await supabase.functions.invoke<{ siteKey: string }>('get-turnstile-key', {
        signal,
        timeout: 12_000,
      })
      if (error) throw error
      if (!data?.siteKey?.trim()) throw new Error('Missing Turnstile site key')
      return data.siteKey
    },
    staleTime: 5 * 60 * 1000,
    retry: false,
    networkMode: 'always',
  })
}
