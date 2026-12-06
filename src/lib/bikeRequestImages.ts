import { toast } from 'sonner'
import { supabase } from '@/integrations/supabase/client'
import type { TFunction } from '@/lib/i18n'

const transfers = new Set<string>()
const changes = new EventTarget()

export function isUploadingBikeImages(requestId: string) {
  return transfers.has(requestId)
}

export function watchBikeImages(requestId: string, callback: () => void) {
  changes.addEventListener(requestId, callback)
  return () => changes.removeEventListener(requestId, callback)
}

export function bikeImageIssue(file: File) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return '{name}: endast JPEG, PNG eller WebP tillåts'
  if (!file.size) return '{name}: bilden är tom'
  if (file.size > 5 * 1024 * 1024) return '{name}: filen är större än fem MB'
  return null
}

export async function uploadBikeImages(requestId: string, viewToken: string, files: File[], t: TFunction) {
  if (!files.length || transfers.has(requestId)) return
  transfers.add(requestId)
  changes.dispatchEvent(new Event(requestId))
  const notification = toast.loading(t('Dina bilder laddas upp. Låt fliken vara öppen.'))
  try {
    const results = await Promise.allSettled(files.map(async file => {
      const body = new FormData()
      body.append('request_id', requestId)
      body.append('view_token', viewToken)
      body.append('file', file)
      const { data, error } = await supabase.functions.invoke('upload-bike-image', { body, timeout: 90_000 })
      return !error && data?.success === true
    }))
    if (results.every(result => result.status === 'fulfilled' && result.value)) {
      toast.success(t('Dina bilder är uppladdade.'), { id: notification })
    } else {
      toast.error(t('Alla bilder kunde inte bekräftas. Ditt ärende är mottaget. Du kan lägga till saknade bilder på ärendesidan.'), { id: notification })
    }
  } finally {
    transfers.delete(requestId)
    changes.dispatchEvent(new Event(requestId))
  }
}
