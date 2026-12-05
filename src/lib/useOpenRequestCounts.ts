import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/integrations/supabase/client'
import { summarizeOpenRequestCounts } from './openRequestCounts'

export function useOpenRequestCounts() {
  return useQuery({
    queryKey: ['cykel-open-request-counts'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_cykel_open_request_counts')
      if (error) throw error
      return data
    },
    select: summarizeOpenRequestCounts,
    staleTime: 5 * 60 * 1000,
    retry: false,
  })
}
