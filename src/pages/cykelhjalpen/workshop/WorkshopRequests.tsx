import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useOutletContext, useSearchParams } from 'react-router-dom'
import { supabase } from '@/integrations/supabase/client'
import { Bike, Loader2, Send, Check, MapPin, RefreshCw, Clock3, Truck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { QuoteDisclaimer } from '@/components/legal/QuoteDisclaimer'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { toast } from 'sonner'
import { formatKrFromOre, useV2Pricing } from '@/lib/v2/pricing'
import { trackEvent } from '@/lib/analytics'
import type { WorkshopContext } from '@/components/cykelhjalpen/WorkshopLayout'
import { urgencyLabel } from '@/lib/bikeRequestForm'
import { getFunctionErrorMessage } from '@/lib/functionErrors'
import { supportsWorkshopAppointments } from '@/lib/workshopQuoteAvailability'
import { useT } from '@/lib/i18n'

interface RequestImage {
  id: string
  url: string
}

interface RequestRow {
  id: string
  bike_type: string
  repair_category: string
  description: string
  city?: string
  area: string | null
  postcode: string | null
  urgency: string | null
  can_drop_off: boolean
  wants_pickup: boolean
  status: string
  created_at: string
  customer_language?: string | null
  images?: RequestImage[]
}

const OFFER_FIELDS = 'id, request_id, paid, status, message, estimated_price_min, estimated_price_max, estimated_time, can_pickup'
const OFFER_FIELDS_WITH_TIME = `${OFFER_FIELDS}, available_from_local` as const

interface ExistingResponse {
  message: string
  estimated_price_min: number | null
  estimated_price_max: number | null
  available_from_local?: string | null
  estimated_time: string | null
  can_pickup: boolean
  id: string
  request_id: string
  paid: boolean
  status: string
}

const emptyForm = {
  message: '',
  estimated_price_min: '',
  estimated_price_max: '',
  available_from_local: '',
  estimated_time: '',
  can_pickup: false,
}

const isDraft = (row: ExistingResponse) => !row.paid && (row.status === 'draft' || row.status === 'pending_payment')

const draftForm = (row?: ExistingResponse) => row && isDraft(row) ? {
  message: row.message ?? '',
  estimated_price_min: row.estimated_price_min?.toString() ?? '',
  estimated_price_max: row.estimated_price_max?.toString() ?? '',
  available_from_local: row.available_from_local?.slice(0, 16) ?? '',
  estimated_time: row.estimated_time ?? '',
  can_pickup: row.can_pickup ?? false,
} : emptyForm

const WorkshopRequests = () => {
  const t = useT()
  // Canonical pricing (contract §2.1): displayed fee = charged fee.
  const feeKr = formatKrFromOre(useV2Pricing().amountOre)
  const { workshop } = useOutletContext<{ workshop: WorkshopContext }>()
  const [requests, setRequests] = useState<RequestRow[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [active, setActive] = useState<string | null>(null)
  const [responses, setResponses] = useState<ExistingResponse[]>([])
  const [form, setForm] = useState(emptyForm)
  const [appointmentsAvailable, setAppointmentsAvailable] = useState(false)
  const [busy, setBusy] = useState<'draft' | 'send' | null>(null)
  const busyRef = useRef(false)
  const loadSequence = useRef(0)
  const [params] = useSearchParams()
  const linkedDraft = params.get('utkast')
  const openedLink = useRef<string | null>(null)

  const responseByRequest = useMemo(
    () => new Map(responses.map((response) => [response.request_id, response])),
    [responses],
  )

  const invalidateLoads = useCallback(() => { ++loadSequence.current }, [])
  const load = useCallback(async () => {
    const sequence = ++loadSequence.current
    setLoading(true)
    setLoadError(null)
    try {
      const [open, supportsTime] = await Promise.all([
        supabase.functions.invoke('list-open-bike-requests'), supportsWorkshopAppointments(),
      ])
      if (open.error || open.data?.error) throw new Error(open.data?.error || await getFunctionErrorMessage(open.error, t('Kunde inte läsa öppna ärenden.')))
      const rows: RequestRow[] = open.data?.requests || []
      const table = supabase.from('workshop_responses')
      const select = supportsTime ? table.select(OFFER_FIELDS_WITH_TIME) : table.select(OFFER_FIELDS)
      const mine = rows.length ? await select
        .eq('workshop_id', workshop.id).in('request_id', rows.map(row => row.id)) : { data: [], error: null }
      if (sequence !== loadSequence.current) return
      if (mine.error) throw new Error(t('Kunde inte läsa dina tidigare offerter.'))
      setAppointmentsAvailable(supportsTime)
      setRequests(rows)
      setResponses(mine.data || [])
    } catch (error) {
      const message = await getFunctionErrorMessage(error, t('Kunde inte läsa öppna ärenden.'))
      if (sequence === loadSequence.current) setLoadError(message)
    } finally {
      if (sequence === loadSequence.current) setLoading(false)
    }
  }, [workshop.id, t])

  useEffect(() => {
    setActive(null)
    setForm(emptyForm)
    openedLink.current = null
    void load()
    return invalidateLoads
  }, [load, workshop.city, invalidateLoads])

  useEffect(() => {
    if (loading || loadError || !linkedDraft || openedLink.current === linkedDraft) return
    openedLink.current = linkedDraft
    const row = responseByRequest.get(linkedDraft)
    if (row && isDraft(row) && requests.some(request => request.id === linkedDraft)) {
      setActive(linkedDraft)
      setForm(draftForm(row))
    } else {
      toast.info(t('Det här utkastet hör till ett ärende som inte längre är öppet.'))
    }
  }, [linkedDraft, loading, loadError, requests, responseByRequest, t])

  const toggleOffer = (requestId: string) => {
    setActive(current => current === requestId ? null : requestId)
    setForm(draftForm(responseByRequest.get(requestId)))
  }

  const validateOffer = (sending: boolean) => {
    if (sending && form.message.trim().length < 20) {
      toast.error(t('Beskriv ditt svar lite mer, minst tjugo tecken.'))
      return false
    }

    const min = form.estimated_price_min ? Number(form.estimated_price_min) : null
    const max = form.estimated_price_max ? Number(form.estimated_price_max) : null

    if ((min !== null && min < 0) || (max !== null && max < 0)) {
      toast.error(t('Priset kan inte vara negativt.'))
      return false
    }
    if ((min !== null && !Number.isInteger(min)) || (max !== null && !Number.isInteger(max))) {
      toast.error(t('Ange priset i hela kronor.'))
      return false
    }
    if (min !== null && max !== null && max < min) {
      toast.error(t('Pris till måste vara samma som eller högre än pris från.'))
      return false
    }
    return true
  }

  const handleSendError = async (error: unknown, result: { error?: string } | null | undefined) => {
    const message = result?.error || await getFunctionErrorMessage(error, '')
    const isFull = /bike_request_full|ärendet är fullt/i.test(message)
    const isCompleted = /valt en (annan )?verkstad/i.test(message)

    if (isFull) {
      toast.error(t('Ärendet är fullt – tre verkstäder har redan svarat.'), {
        description: t('Offerten kunde inte skickas eftersom ärendet redan är fullt.'),
        duration: 10000,
      })
    } else if (isCompleted) {
      toast.info(t('Kunden har redan valt en verkstad för det här ärendet.'), { duration: 8000 })
    } else {
      toast.error(t('Kunde inte skicka offerten.'), {
        description: message || t('Något gick fel. Dina uppgifter finns kvar så att du kan försöka igen.'),
        duration: 8000,
      })
    }
  }

  const saveOffer = async (requestId: string, action: 'draft' | 'send') => {
    if (busyRef.current || !validateOffer(action === 'send')) return
    const existing = responseByRequest.get(requestId)
    if (existing && !isDraft(existing)) return
    busyRef.current = true
    setBusy(action)
    try {
      const offer = {
        message: form.message.trim(),
        estimated_price_min: form.estimated_price_min ? Number(form.estimated_price_min) : null,
        estimated_price_max: form.estimated_price_max ? Number(form.estimated_price_max) : null,
        ...(appointmentsAvailable && { available_from_local: form.available_from_local || null }),
        estimated_time: form.estimated_time.trim() || null,
        can_pickup: form.can_pickup,
      }
      const table = supabase.from('workshop_responses')
      const write = existing
        ? table.update(offer).eq('id', existing.id).in('status', ['draft', 'pending_payment'])
        : table.insert({ request_id: requestId, workshop_id: workshop.id, ...offer, status: 'draft' })
      const select = appointmentsAvailable ? write.select(OFFER_FIELDS_WITH_TIME) : write.select(OFFER_FIELDS)
      const { data: saved, error } = await select.maybeSingle()
      if (error || !saved) {
        if (!error || error.code === '23505') {
          setActive(null)
          await load()
          toast.info(t('Offerten har ändrats. Kontrollera dess status innan du fortsätter.'))
        } else {
          toast.error(t('Kunde inte spara offerten.'), { description: error.message })
        }
        return
      }
      const remember = (row: ExistingResponse) => setResponses(previous =>
        [...previous.filter(item => item.request_id !== requestId), row])
      remember(saved)
      if (action === 'draft') {
        setActive(null)
        toast.success(t('Utkastet är sparat.'))
        return
      }

      const { data: result, error: sendError } = await supabase.functions.invoke('submit-bike-response', {
        body: { response_id: saved.id },
      })
      if (sendError || result?.error) {
        await handleSendError(sendError, result)
        return
      }

      remember({ ...saved, paid: Boolean(result?.paid ?? saved.paid), status: 'sent' })
      setActive(null)
      setForm(emptyForm)
      if (!result?.already_sent) {
        toast.success(t('Offerten är skickad! ✅'), {
          description: t('Kunden har fått ett mejl. Du betalar bara om kunden väljer dig.'),
        })
        trackEvent('Offer Submitted', { city: workshop.city, source: 'free_to_answer' })
      }
    } catch (error) {
      toast.error(t('Det gick inte att slutföra åtgärden.'), {
        description: await getFunctionErrorMessage(error, t('Något gick fel. Dina uppgifter finns kvar så att du kan försöka igen.')),
      })
    } finally {
      busyRef.current = false
      setBusy(null)
    }
  }

  if (!workshop.approved) {
    return <div className="sticker bg-card p-6 text-center text-muted-foreground">{t('Ditt konto väntar på godkännande.')}</div>
  }

  return (
    <div>
      <div className="flex items-start justify-between gap-3 mb-6">
        <div>
          <h1 className="font-display text-2xl font-bold">{t('Öppna ärenden')}</h1>
          <p className="text-sm text-muted-foreground mt-1 flex items-center gap-1">
            <MapPin className="h-3.5 w-3.5" /> {t('Din verkstad i {city}', { city: workshop.city })}
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => void load()} disabled={loading || Boolean(busy)}>
          <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} /> {t('Uppdatera')}
        </Button>
      </div>

      {loading ? (
        <div className="flex justify-center py-10"><Loader2 className="animate-spin" /></div>
      ) : loadError ? (
        <div className="sticker bg-card p-6 text-center">
          <p className="text-destructive mb-4">{loadError}</p>
          <Button onClick={load} variant="outline">{t('Försök igen')}</Button>
        </div>
      ) : requests.length === 0 ? (
        <div className="sticker rounded-3xl bg-card p-10 text-center">
          <div className="inline-flex items-center justify-center rounded-2xl bg-muted p-4 mb-4">
            <Bike className="h-8 w-8 text-muted-foreground" />
          </div>
          <p className="font-display text-xl mb-1">{t('Inga öppna ärenden i {city} just nu', { city: workshop.city })}</p>
          <p className="text-sm text-muted-foreground">{t('Nya ärenden dyker upp här så fort cyklister i din stad skickar in.')}</p>
        </div>
      ) : (
        <div className="space-y-4">
          {requests.map((request) => {
            const existing = responseByRequest.get(request.id)
            const sent = existing && !isDraft(existing)

            return (
              <div key={request.id} className="sticker rounded-3xl bg-card p-5 md:p-6">
                <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="inline-flex items-center justify-center rounded-xl bg-primary/10 p-1.5"><Bike className="h-4 w-4 text-primary" /></span>
                      <span className="font-display font-bold">{t(request.bike_type)}</span>
                      <span className="text-muted-foreground text-sm">· {t(request.repair_category)}</span>
                    </div>
                    <p className="text-sm mt-2 whitespace-pre-wrap">{request.description}</p>
                    <div className="flex gap-2 mt-3 text-xs flex-wrap">
                      {(request.area || request.city) && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 font-medium text-muted-foreground">
                          <MapPin className="h-3 w-3" /> {[request.area, request.city].filter(Boolean).join(', ')}
                        </span>
                      )}
                      {request.postcode && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 font-medium text-muted-foreground">{request.postcode}</span>
                      )}
                      {request.urgency && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-brand-sun/40 px-2.5 py-1 font-medium">
                          <Clock3 className="h-3 w-3" /> {t(urgencyLabel(request.urgency))}
                        </span>
                      )}
                      {request.customer_language === 'en' && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-brand-mint/40 px-2.5 py-1 font-bold" title={t('Kunden skickade ärendet på engelska och förväntar sig svar på engelska.')}>
                          🇬🇧 {t('Svara på engelska')}
                        </span>
                      )}
                      {request.wants_pickup && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 font-medium text-primary">
                          <Truck className="h-3 w-3" /> {t('Önskar hämtning')}
                        </span>
                      )}
                    </div>
                    {request.images && request.images.length > 0 && (
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-4">
                        {request.images.map((image) => (
                          <a key={image.id} href={image.url} target="_blank" rel="noreferrer" className="block aspect-square overflow-hidden rounded-lg border bg-muted">
                            <img src={image.url} alt={t('Bild på cykelproblemet')} className="h-full w-full object-cover" loading="lazy" />
                          </a>
                        ))}
                      </div>
                    )}
                  </div>

                  {sent ? (
                    <span className="text-sm flex items-center gap-1.5 rounded-full bg-[hsl(var(--brand-mint)/0.15)] text-[hsl(var(--brand-mint))] font-medium px-3 py-1.5">
                      <Check className="h-4 w-4" /> {existing.status === 'lost' ? t('Kunden valde en annan') : t('Offert skickad')}
                    </span>
                  ) : (
                    <Button size="sm" onClick={() => toggleOffer(request.id)} disabled={Boolean(busy)}>
                      {active === request.id ? t('Stäng') : existing ? t('Fortsätt med utkast') : t('Lämna offert')}
                    </Button>
                  )}
                </div>

                {active === request.id && !sent && (
                  <fieldset disabled={Boolean(busy)} className="mt-5 min-w-0 space-y-4 rounded-2xl border-2 border-dashed border-border bg-muted/40 p-5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <Label htmlFor={`min-${request.id}`}>{t('Pris från (kr, inkl. moms)')}</Label>
                        <Input id={`min-${request.id}`} type="number" min="0" step="1" value={form.estimated_price_min} onChange={(event) => setForm({ ...form, estimated_price_min: event.target.value })} className="rounded-xl border-2 bg-background" />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor={`max-${request.id}`}>{t('Pris till (kr, inkl. moms)')}</Label>
                        <Input id={`max-${request.id}`} type="number" min="0" step="1" value={form.estimated_price_max} onChange={(event) => setForm({ ...form, estimated_price_max: event.target.value })} className="rounded-xl border-2 bg-background" />
                      </div>
                    </div>
                    {appointmentsAvailable && <div className="space-y-1.5">
                      <Label htmlFor={`available-${request.id}`}>{t('Första lediga tid (svensk tid)')}</Label>
                      <Input id={`available-${request.id}`} type="datetime-local" value={form.available_from_local}
                        onChange={event => setForm({ ...form, available_from_local: event.target.value })} className="min-w-0 rounded-xl border-2 bg-background" />
                    </div>}
                    <div className="space-y-1.5">
                      <Label htmlFor={`time-${request.id}`}>{t('Beräknad tid')}</Label>
                      <Input id={`time-${request.id}`} value={form.estimated_time} onChange={(event) => setForm({ ...form, estimated_time: event.target.value })} placeholder={t('Exempel: cirka en timme eller två arbetsdagar')} className="rounded-xl border-2 bg-background" />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor={`message-${request.id}`}>{t('Meddelande till kunden')}</Label>
                      <Textarea id={`message-${request.id}`} rows={4} value={form.message} onChange={(event) => setForm({ ...form, message: event.target.value })} placeholder={t('Beskriv vad ni rekommenderar, vad priset omfattar och när ni kan ta emot cykeln.')} className="rounded-xl border-2 bg-background" />
                    </div>
                    <p className="text-xs text-muted-foreground rounded-xl bg-background border border-border px-3 py-2">
                      {t('Offerten ska gälla det problem kunden beskrivit ovan. Avviker felet från beskrivningen ska kunden informeras och godkänna det nya priset innan arbetet fortsätter.')}
                    </p>
                    <label className="flex items-center gap-2 text-sm font-medium">
                      <input type="checkbox" className="h-4 w-4 rounded" checked={form.can_pickup} onChange={(event) => setForm({ ...form, can_pickup: event.target.checked })} />
                      {t('Vi kan hämta cykeln')}
                    </label>
                    <div className="rounded-xl bg-background p-3.5 text-xs text-muted-foreground border">
                      {t('Det är kostnadsfritt att svara. Först om kunden väljer dig betalar du {price} kr exkl. moms – eller så dras ett gratis-lead automatiskt om du har kvar.', { price: feeKr })}
                    </div>
                    <QuoteDisclaimer variant="workshop" />
                    <div className="flex flex-wrap gap-3">
                      <Button onClick={() => saveOffer(request.id, 'send')} className="rounded-xl cta-playful h-11">
                        {busy === 'send' ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
                        {busy === 'send' ? t('Skickar offerten…') : t('Skicka offerten – kostnadsfritt')}
                      </Button>
                      <Button variant="outline" onClick={() => saveOffer(request.id, 'draft')}
                        disabled={!Object.values(form).some(value => typeof value === 'string' ? value.trim() : value)}
                        className="rounded-xl h-11">{busy === 'draft' ? t('Sparar…') : t('Spara utkast')}</Button>
                    </div>
                  </fieldset>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

export default WorkshopRequests
