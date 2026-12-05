import { supabase } from '@/integrations/supabase/client'

// Older Edge versions reject GET. Keep quote submission available in that case.
export async function supportsWorkshopAppointments(): Promise<boolean> {
  try {
    const { data, error } = await supabase.functions.invoke('submit-workshop-quote-link',
      { method: 'GET', timeout: 3000 })
    return !error && data?.available_from_local === true
  } catch {
    return false
  }
}
