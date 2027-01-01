import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/integrations/supabase/client'
import { summarizeOpenRequestCounts } from './openRequestCounts'
import { asV2Client } from './v2/optionalClient'

export function useOpenRequestCounts() {
  return useQuery({
    queryKey: ['cykel-open-request-counts'],
    queryFn: async () => {
      const { data, error } = await asV2Client(supabase).rpc('get_cykel_open_request_counts')
      if (error) throw error
      return data
    },
    select: summarizeOpenRequestCounts,
    staleTime: 5 * 60 * 1000,
    retry: false,
  })
}
