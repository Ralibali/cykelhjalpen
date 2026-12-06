import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { supabase } from '@/integrations/supabase/client'
import CykelNavbar from '@/components/cykelhjalpen/CykelNavbar'
import CykelFooter from '@/components/cykelhjalpen/CykelFooter'
import { formatQuotePrice } from '@/lib/quotePrice'
import { urgencyLabel } from '@/lib/bikeRequestForm'
import { bikeImageIssue, isUploadingBikeImages, uploadBikeImages, watchBikeImages } from '@/lib/bikeRequestImages'
import { requestPath } from '@/lib/cykelCities'
import { toEnglishPath } from '@/i18n/routes'
import { QuoteDisclaimer } from '@/components/legal/QuoteDisclaimer'
import { motion } from 'framer-motion'
import { AlertTriangle, Bike, CheckCircle2, Clock3, ExternalLink, Loader2, Mail, MapPin, Phone, RefreshCw, Truck } from 'lucide-react'
import { Helmet } from 'react-helmet-async'
import { Button } from '@/components/ui/button'
import { toast } from 'sonner'
import { trackClick } from '@/hooks/usePageTracking'
import { trackEvent } from '@/lib/analytics'
import { useLanguage } from '@/lib/i18n'
import { getFunctionErrorMessage } from '@/lib/functionErrors'
import { closedChoiceDaysLeft, publishedQuotesStatusCopy } from '@/lib/customerChoiceCopy'
import { useV2Flag } from '@/lib/v2/useV2Flag'
import OutcomeReviewCard from '@/components/cykelhjalpen/OutcomeReviewCard'
import WorkshopRatingBadge from '@/components/cykelhjalpen/WorkshopRatingBadge'
import CustomerRetentionSection from '@/components/cykelhjalpen/CustomerRetentionSection'
import type { V2RetentionState, V2ServiceHistoryItem } from '@/lib/v2/retention'

interface WorkshopResponse {
  id: string
  message: string
  estimated_price_min: number | null
  estimated_price_max: number | null
  available_from_local?: string | null
  estimated_time: string | null
  can_pickup: boolean
  status: string
  /** Backend sätter true först när vinsten är reglerad – då finns kontaktvägar. */
  contact_unlocked?: boolean
  workshop: {
    id?: string
    company_name: string
    phone: string | null
    email: string | null
    website: string | null
  } | null
}


interface RequestData {
  id: string
  customer_name: string
  bike_type: string
  repair_category: string
  description: string
  city: string
  urgency: string | null
  can_drop_off: boolean
  wants_pickup: boolean
  status: string
  admin_status: string
  rejected_reason: string | null
  created_at: string
  closed_at?: string | null
}

interface RequestImage {
  id: string
  url: string
}

const POLL_MS = 30_000

const safeWebsite = (website: string | null | undefined) => {
  if (!website) return null
  try {
    const url = new URL(website)
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString() : null
  } catch {
    return null
  }
}

const CustomerResponses = () => {
  const { token = '' } = useParams()
  return <CustomerRequestDetails key={token} token={token} />
}

const CustomerRequestDetails = ({ token }: { token: string }) => {
  const { lang, t } = useLanguage()
  const receipt = useLocation().state
  const photoRequestId = typeof receipt?.photoRequestId === 'string' ? receipt.photoRequestId : ''
  const expectedPhotos: number = receipt?.expectedPhotos ?? 0
  const [photoBusy, setPhotoBusy] = useState(() => isUploadingBikeImages(photoRequestId))
  const [photosConfirmed, setPhotosConfirmed] = useState(false)
  const availability = (value?: string | null) => {
    if (!value) return t('Ej angiven')
    // Use the workshop's wall-clock time, regardless of the visitor's time zone.
    const date = new Date(value + 'Z')
    if (!Number.isFinite(date.getTime())) return t('Ej angiven')
    return <time dateTime={value}>{date.toLocaleString(lang === 'en' ? 'en-GB' : 'sv-SE',
      { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' })}</time>
  }
  const loadSequence = useRef(0)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [request, setRequest] = useState<RequestData | null>(null)
  const [responses, setResponses] = useState<WorkshopResponse[]>([])
  const [images, setImages] = useState<RequestImage[]>([])
  const [history, setHistory] = useState<V2ServiceHistoryItem[]>([])
  const [retention, setRetention] = useState<V2RetentionState | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [confirmingId, setConfirmingId] = useState<string | null>(null)
  const [selectingId, setSelectingId] = useState<string | null>(null)
  const knownIdsRef = useRef<Set<string>>(new Set())
  const firstLoadRef = useRef(true)

  const winner = responses.find((response) => response.status === 'won') || null
  const sortPrice = (row: WorkshopResponse) => row.estimated_price_min ?? row.estimated_price_max ?? Number.POSITIVE_INFINITY
  const sortedResponses = [...responses].sort((a, b) => sortPrice(a) - sortPrice(b))
  const hasWinner = Boolean(winner) || request?.status === 'completed'
  // Vinsten är reglerad först när backend släppt kontaktuppgifterna.
  const winnerSettled = Boolean(winner?.contact_unlocked)
  const expired = request?.status === 'expired' || request?.status === 'choice_expired'
  const shouldRefresh = !!token && request?.admin_status !== 'rejected' && !expired
    && !(request?.status === 'completed' && winnerSettled)

  // V2 S3: aggregerade betyg på offertkorten — published-only, flagg-gated.
  const reviewStatsFlag = useV2Flag('v2.reviews.verified_reviews')
  const [ratingStats, setRatingStats] = useState<Record<string, { avg_rating: number | null; published_count: number }>>({})

  useEffect(() => {
    if (!reviewStatsFlag || responses.length === 0) return
    const workshopIds = [...new Set(responses.map((r) => r.workshop?.id).filter(Boolean))] as string[]
    if (workshopIds.length === 0) return
    let alive = true
    supabase
      .from('v2_workshop_review_stats')
      .select('workshop_id, avg_rating, published_count')
      .in('workshop_id', workshopIds)
      .then(({ data }) => {
        if (!alive || !data) return
        const map: Record<string, { avg_rating: number | null; published_count: number }> = {}
        for (const row of data) {
          map[row.workshop_id] = { avg_rating: row.avg_rating, published_count: row.published_count }
        }
        setRatingStats(map)
      })
    return () => { alive = false }
  }, [reviewStatsFlag, responses])


  const invalidateLoads = useCallback(() => { ++loadSequence.current }, [])
  const load = useCallback(async (showSpinner = false) => {
    if (!token) { setLoading(false); return }
    const sequence = ++loadSequence.current
    if (showSpinner) setRefreshing(true)
    try {
      const mailbox = new URLSearchParams(window.location.hash.slice(1)).get('mailbox')
      const { data, error } = await supabase.functions.invoke('get-bike-request-by-token', {
        timeout: 15_000,
        body: { token, ...(mailbox ? { mailbox } : {}) },
      })
      if (sequence !== loadSequence.current) return
      if (error) throw error
      if (data?.error) throw new Error(data.error)

      setLoadError(null)
      const nextResponses: WorkshopResponse[] = data?.responses || []
      setRequest(data?.request || null)
      setImages(data?.images || [])
      setPhotosConfirmed(true)
      // V2 S8: servicehistorik + samtycke finns bara med när flaggan är på.
      setHistory(Array.isArray(data?.history) ? data.history : [])
      setRetention(data?.retention ?? null)

      if (firstLoadRef.current) {
        knownIdsRef.current = new Set(nextResponses.map((response) => response.id))
        firstLoadRef.current = false
      } else {
        for (const response of nextResponses) {
          if (!knownIdsRef.current.has(response.id)) {
            knownIdsRef.current.add(response.id)
            toast.success(t('Nytt prisförslag från {name}', { name: response.workshop?.company_name || t('verkstad') }))
          }
        }
      }
      setResponses(nextResponses)
    } catch (error) {
      // Ett tillfälligt fel vid bakgrundsuppdateringen ska inte ersätta det
      // som redan visas – felkortet bara när inget har laddats ännu.
      if (firstLoadRef.current && sequence === loadSequence.current) {
        const message = await getFunctionErrorMessage(error, t('Kunde inte läsa ärendet just nu.'))
        if (sequence === loadSequence.current) setLoadError(message)
      }
    } finally {
      if (sequence === loadSequence.current) {
        setLoading(false)
        setRefreshing(false)
      }
    }
  }, [token, t])

  useEffect(() => {
    let mounted = true
    const unsubscribe = watchBikeImages(photoRequestId, () => {
      setPhotosConfirmed(false)
      if (isUploadingBikeImages(photoRequestId)) {
        setPhotoBusy(true)
      } else {
        // Reconcile with the server before offering another upload. A lost
        // response can still mean that the server stored the image.
        void load().finally(() => { if (mounted) setPhotoBusy(isUploadingBikeImages(photoRequestId)) })
      }
    })
    setPhotoBusy(isUploadingBikeImages(photoRequestId))
    void load()
    return () => {
      mounted = false
      unsubscribe()
      invalidateLoads()
    }
  }, [load, invalidateLoads, photoRequestId])

  useEffect(() => {
    if (!shouldRefresh) return
    const id = window.setInterval(() => { if (document.visibilityState === 'visible') void load() }, POLL_MS)
    const onVisible = () => { if (document.visibilityState === 'visible') load() }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [shouldRefresh, load])

  const addMissingImages = (event: ChangeEvent<HTMLInputElement>) => {
    if (!request || photoRequestId !== request.id || !photosConfirmed || isUploadingBikeImages(request.id)) return
    const files = Array.from(event.target.files ?? [])
    event.target.value = ''
    const remaining = Math.min(expectedPhotos, 4) - images.length
    if (files.length > remaining) {
      toast.error(remaining === 1 ? t('Det finns plats för en bild till.') : t('Välj högst {count} bilder.', { count: remaining }))
      return
    }
    for (const file of files) {
      const issue = bikeImageIssue(file)
      if (issue) {
        toast.error(t(issue, { name: file.name }))
        return
      }
    }
    void uploadBikeImages(request.id, token, files, t)
  }

  const handleContact = (response: WorkshopResponse, channel: 'phone' | 'email' | 'website') => {
    trackClick('quote_contact_clicked', response.workshop?.company_name || 'verkstad', {
      workshop_id: response.workshop?.id,
      workshop_name: response.workshop?.company_name,
      channel,
      response_id: response.id,
    })
    // Buyer initiating contact with a workshop is our strongest client-side
    // "offer accepted" signal. Only pass low-cardinality city – no IDs, names
    // or free text – so this stays privacy-safe in Plausible.
    if (request?.city) trackEvent('Offer Accepted', { city: request.city })
  }

  // Kunden väljer vinnande verkstad. Valet är slutgiltigt och reglerar
  // ärendet: vinnaren betalar vinstavgiften (eller drar ett gratis-lead) och
  // får kundens kontaktuppgifter, övriga svar markeras som ej valda.
  const pickWinner = async (response: WorkshopResponse) => {
    if (!token || selectingId) return
    setSelectingId(response.id)
    try {
      const { data, error } = await supabase.functions.invoke('select-bike-winner', {
        body: { token, response_id: response.id },
      })
      if (error) throw error
      if (data?.error) throw new Error(data.error)

      toast.success(t('Du har valt {name}!', { name: response.workshop?.company_name || t('verkstaden') }), {
        description: data?.settled
          ? t('Verkstaden har fått dina kontaktuppgifter och hör av sig till dig inom kort.')
          : t('Verkstaden har meddelats och hör av sig så snart uppdraget är aktiverat.'),
      })

      if (request?.city) trackEvent('Winner Selected', { city: request.city })
      setConfirmingId(null)
      await load()
    } catch (error) {
      toast.error(t('Kunde inte registrera valet.'), {
        description: await getFunctionErrorMessage(error, t('Försök igen om en stund.')),
      })
      // Ärendet kan redan vara valt eller ha gått ut – hämta om så att
      // inaktuella val-knappar försvinner.
      await load()
    } finally {
      setSelectingId(null)
    }
  }

  const mailSubject = (companyName?: string) =>
    encodeURIComponent(companyName ? t('Angående prisförslag på cykelreparation från {name}', { name: companyName }) : t('Angående prisförslag på cykelreparation'))

  const statusCard = () => {
    if (!request) return null

    if (request.admin_status === 'rejected') {
      return (
        <div className="sticker rounded-3xl border-destructive/30 bg-destructive/5 p-6 md:p-7 mb-8">
          <div className="flex items-center gap-3 mb-3">
            <span className="inline-flex items-center justify-center rounded-2xl bg-destructive/10 p-2.5">
              <AlertTriangle className="h-5 w-5 text-destructive" />
            </span>
            <h1 className="font-display text-2xl">{t('Ärendet behöver hjälp')}</h1>
          </div>
          <p className="text-sm">{t('Vi kunde inte publicera ärendet i sin nuvarande form.')}</p>
          {request.rejected_reason && <p className="text-sm mt-2"><strong>{t('Anledning:')}</strong> {request.rejected_reason}</p>}
          <p className="text-sm mt-3">{t('Kontakta')} <a className="underline font-medium" href="mailto:info@auroramedia.se">info@auroramedia.se</a> {t('så hjälper vi dig vidare.')}</p>
        </div>
      )
    }

    if (request.admin_status !== 'approved') {
      return (
        <div className="sticker rounded-3xl bg-brand-sun/30 p-6 md:p-7 mb-8">
          <div className="flex items-center gap-3 mb-3">
            <span className="inline-flex items-center justify-center rounded-2xl bg-background/60 p-2.5">
              <Bike className="h-5 w-5" />
            </span>
            <h1 className="font-display text-2xl">{t('Tack {name}!', { name: request.customer_name })}</h1>
          </div>
          <p className="text-sm">{t('Ditt ärende är mottaget och granskas innan det publiceras för verkstäder i {city}. Du får ett mejl när granskningen är klar.', { city: request.city })}</p>
        </div>
      )
    }

    if (request.status === 'completed') {
      return (
        <div className="sticker rounded-3xl bg-[hsl(var(--brand-mint)/0.12)] p-6 md:p-7 mb-8">
          <div className="flex items-center gap-3 mb-3">
            <span className="inline-flex items-center justify-center rounded-2xl bg-[hsl(var(--brand-mint)/0.2)] p-2.5">
              <CheckCircle2 className="h-5 w-5 text-[hsl(var(--brand-mint))]" />
            </span>
            <h1 className="font-display text-2xl">{t('Du har valt verkstad')}</h1>
          </div>
          <p className="text-sm">
            {winnerSettled
              ? t('{name} har fått dina kontaktuppgifter och hör av sig till dig inom kort.', { name: winner?.workshop?.company_name || t('Verkstaden') })
              : t('{name} har meddelats och hör av sig så snart uppdraget är aktiverat.', { name: winner?.workshop?.company_name || t('Verkstaden') })}
          </p>

        </div>
      )
    }

    if (expired) {
      const base = lang === 'en' ? toEnglishPath('/skicka-arende')! : '/skicka-arende'
      const newRequestPath = requestPath({ city: request.city, problem: request.repair_category }, base)
      return (
        <section className="sticker mb-8 rounded-3xl bg-card p-6">
          <h1 className="font-display text-2xl">{t('Ärendet är avslutat')}</h1>
          <p className="my-3 text-sm">{t(publishedQuotesStatusCopy({ status: request.status, quoteCount: responses.length }).text)}</p>
          <Button asChild><Link to={newRequestPath}>{t('Skapa ett nytt ärende')}</Link></Button>
        </section>
      )
    }

    return (
      <div className="sticker rounded-3xl bg-[hsl(var(--brand-mint)/0.12)] p-6 md:p-7 mb-8">
        <div className="flex items-center gap-3 mb-3">
          <span className="inline-flex items-center justify-center rounded-2xl bg-[hsl(var(--brand-mint)/0.2)] p-2.5">
            <CheckCircle2 className="h-5 w-5 text-[hsl(var(--brand-mint))]" />
          </span>
          <h1 className="font-display text-2xl">{t('Ärendet är publicerat')}</h1>
        </div>
        <p className="text-sm">
          {(() => {
            const copy = publishedQuotesStatusCopy({
              status: request.status,
              quoteCount: responses.length,
              city: request.city,
              daysLeft: closedChoiceDaysLeft(request.closed_at),
            })
            return t(copy.text, copy.vars)
          })()}
        </p>

      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background">
      <Helmet>
        <title>{t('Mitt cykelärende | Cykelhjälpen')}</title>
        <meta name="robots" content="noindex, nofollow" />
        <meta name="referrer" content="no-referrer" />
      </Helmet>
      <CykelNavbar />
      <main className="container mx-auto px-4 py-12 max-w-3xl">
        {loading ? (
          <div className="flex justify-center py-20"><Loader2 className="animate-spin" /></div>
        ) : loadError ? (
          <div className="sticker bg-card p-8 text-center">
            <h1 className="font-display text-2xl font-bold mb-2">{t('Kunde inte läsa ärendet')}</h1>
            <p className="text-muted-foreground mb-5">{loadError}</p>
            <Button onClick={() => load(true)} disabled={refreshing}>
              {refreshing ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <RefreshCw className="h-4 w-4 mr-2" />}
              {t('Försök igen')}
            </Button>
          </div>
        ) : !request ? (
          <div className="sticker bg-card p-8 text-center">
            <h1 className="font-display text-2xl font-bold mb-2">{t('Ärendet hittades inte')}</h1>
            <p className="text-muted-foreground">{t('Kontakta info@auroramedia.se om du behöver hjälp.')}</p>
          </div>
        ) : (
          <>
            {statusCard()}

            {winnerSettled && winner?.workshop?.company_name && token && (
              <OutcomeReviewCard token={token} workshopName={winner.workshop.company_name} />
            )}
            {token && (
              <CustomerRetentionSection
                token={token}
                request={request}
                history={history}
                retention={retention}
              />
            )}

            <section className="sticker rounded-3xl bg-card p-6 mb-8" aria-labelledby="request-summary-heading">
              <h2 id="request-summary-heading" className="font-display text-lg mb-3">{t('Ditt ärende')}</h2>
              <div className="flex flex-wrap gap-2 mb-4">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-3 py-1.5 text-xs font-medium"><MapPin className="h-3.5 w-3.5 text-primary" /> {request.city}</span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-3 py-1.5 text-xs font-medium"><Bike className="h-3.5 w-3.5 text-primary" /> {t(request.bike_type)}</span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-3 py-1.5 text-xs font-medium">{t(request.repair_category)}</span>
                {request.urgency && <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-sun/40 px-3 py-1.5 text-xs font-medium"><Clock3 className="h-3.5 w-3.5" /> {t(urgencyLabel(request.urgency))}</span>}
                {request.wants_pickup && <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1.5 text-xs font-medium text-primary"><Truck className="h-3.5 w-3.5" /> {t('Önskar hämtning')}</span>}
              </div>
              <p className="text-sm whitespace-pre-wrap leading-relaxed">{request.description}</p>
            </section>

            {(images.length > 0 || expectedPhotos > 0) && (
              <section className="mb-8" aria-labelledby="request-images-heading">
                <h2 id="request-images-heading" className="font-display text-xl mb-3">{t('Dina bilder')}</h2>
                {images.length < expectedPhotos && (
                  <div className="mb-3 space-y-2">
                    <p role="status" className="text-sm text-muted-foreground">
                      {t('Uppladdade bilder ({count} av {total})', { count: images.length, total: expectedPhotos })}
                    </p>
                    {photoRequestId === request.id && !photoBusy && !photosConfirmed && (
                      <Button variant="outline" onClick={() => void load()}>{t('Kontrollera bilder igen')}</Button>
                    )}
                    {photoRequestId === request.id && !photoBusy && photosConfirmed && (
                      <label className="inline-flex min-h-11 cursor-pointer items-center rounded-xl border border-input px-4 text-sm font-medium focus-within:ring-2 focus-within:ring-ring">
                        {t('Lägg till saknade bilder')}
                        <input type="file" multiple accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={addMissingImages} />
                      </label>
                    )}
                  </div>
                )}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {images.map((image) => (
                    <a key={image.id} href={image.url} target="_blank" rel="noreferrer" className="block aspect-square overflow-hidden rounded-2xl border-2 border-foreground bg-muted hover:opacity-90 transition">
                      <img src={image.url} alt={t('Uppladdad bild på cykelproblemet')} className="h-full w-full object-cover" loading="lazy" />
                    </a>
                  ))}
                </div>
              </section>
            )}

            <div className="flex items-center justify-between gap-3 mb-4">
              <h2 className="font-display text-xl">{t('Prisförslag ({count})', { count: responses.length })}</h2>
              {request.admin_status === 'approved' && shouldRefresh && (
                <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                  <span className="relative flex h-2 w-2"><span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[hsl(var(--brand-mint))] opacity-75" /><span className="relative inline-flex rounded-full h-2 w-2 bg-[hsl(var(--brand-mint))]" /></span>
                  {t('Uppdateras automatiskt')}
                </span>
              )}
            </div>

            {responses.length === 0 ? (
              <div className="sticker rounded-3xl bg-card p-8 text-center">
                <span className="inline-flex items-center justify-center rounded-2xl bg-muted p-4 mb-3">
                  <Clock3 className="h-6 w-6 text-muted-foreground" />
                </span>
                <p className="text-sm text-muted-foreground">
                  {expired ? t('Det finns inga prisförslag att visa för det här ärendet.') : request.admin_status === 'approved'
                    ? t('Inga prisförslag ännu. Verkstäderna svarar utifrån kapacitet och typ av reparation.')
                    : t('Prisförslag visas här efter att ärendet har godkänts och en verkstad har svarat.')}
                </p>
              </div>
            ) : (
              <>
                {!hasWinner && !expired && sortedResponses.length > 1 && (
                  <section aria-labelledby="compare-quotes" className="mb-5 rounded-2xl border-2 border-border bg-card px-4 sm:px-6">
                    <h3 id="compare-quotes" className="border-b py-3 font-semibold">{t('Jämför pris, tid och hämtning')}</h3>
                    <ul className="divide-y">
                      {sortedResponses.map(quote => (
                        <li key={quote.id} className="py-3 [overflow-wrap:anywhere]">
                          <h4 className="font-semibold">{quote.workshop?.company_name || t('Cykelverkstad')}</h4>
                          <dl className="mt-2 grid grid-cols-3 gap-x-2 text-sm">
                            <div><dt className="text-xs text-muted-foreground">{t('Pris inkl. moms')}</dt><dd>{formatQuotePrice(quote, t)}</dd></div>
                            <div><dt className="text-xs text-muted-foreground">{t('Första lediga tid')}</dt><dd>{availability(quote.available_from_local)}</dd></div>
                            <div><dt className="text-xs text-muted-foreground">{t('Hämtning')}</dt><dd>{quote.can_pickup ? t('Erbjuds') : t('Ej erbjuden')}</dd></div>
                          </dl>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
                <ol className="space-y-4 list-none p-0">
                {sortedResponses.map((response, index) => {
                  const email = response.workshop?.email
                  const phone = response.workshop?.phone
                  const website = safeWebsite(response.workshop?.website)
                  const company = response.workshop?.company_name
                  const isWinner = response.status === 'won'
                  const isLoser = hasWinner && !isWinner
                  // Kontaktvägar visas bara för en vald verkstad vars vinst är reglerad.
                  const contactUnlocked = isWinner && Boolean(response.contact_unlocked)

                  return (
                    <motion.li
                      key={response.id}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.4, delay: index * 0.08, ease: [0.22, 1, 0.36, 1] }}
                      className={isLoser ? 'opacity-60' : ''}
                    >
                      <article className={`sticker rounded-3xl bg-card p-6 ${isWinner ? 'ring-2 ring-[hsl(var(--brand-mint))] ring-offset-2 ring-offset-background' : ''}`}>
                        <div className="flex justify-between items-start gap-3 mb-3">
                          <div className="min-w-0 flex items-start gap-3">
                            <span className="hidden sm:inline-flex shrink-0 items-center justify-center h-11 w-11 rounded-2xl bg-primary/10 font-display text-lg text-primary">
                              {(company || t('C')).charAt(0).toUpperCase()}
                            </span>
                            <div className="min-w-0">
                              <h3 className="font-display text-xl leading-tight [overflow-wrap:anywhere]">{company || t('Cykelverkstad')}</h3>
                              {reviewStatsFlag && response.workshop?.id && ratingStats[response.workshop.id] && (
                                <WorkshopRatingBadge
                                  avgRating={ratingStats[response.workshop.id].avg_rating}
                                  publishedCount={ratingStats[response.workshop.id].published_count}
                                  className="mt-1"
                                />
                              )}
                              {isWinner && (
                                <span className="inline-flex items-center gap-1 mt-1.5 text-xs font-semibold bg-[hsl(var(--brand-mint)/0.15)] text-[hsl(var(--brand-mint))] px-2.5 py-1 rounded-full">
                                  <CheckCircle2 className="h-3 w-3" /> {t('Ditt val')}
                                </span>
                              )}
                              {isLoser && (
                                <span className="inline-flex items-center gap-1 mt-1.5 text-xs font-semibold bg-muted text-muted-foreground px-2.5 py-1 rounded-full">
                                  {t('Ej vald')}
                                </span>
                              )}
                            </div>
                          </div>
                          <span className="text-right">
                            <span className="block font-display text-base sm:text-xl">{formatQuotePrice(response, t)}</span>
                            {(response.estimated_price_min != null || response.estimated_price_max != null) && (
                              <span className="block text-xs text-muted-foreground">{t('inkl. moms')}</span>
                            )}
                          </span>
                        </div>
                        <p className="text-sm mb-3 whitespace-pre-wrap leading-relaxed">{response.message}</p>
                        <div className="flex flex-wrap gap-2 mb-2">
                          {response.available_from_local && (
                            <span className="text-sm">{t('Första lediga tid')} · {availability(response.available_from_local)}</span>
                          )}
                          {response.estimated_time && (
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground">
                              <Clock3 className="h-3 w-3" /> {t('Beräknad tid')} · {response.estimated_time}
                            </span>
                          )}
                          {response.can_pickup && (
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary">
                              <Truck className="h-3 w-3" /> {t('Kan hämta cykeln')}
                            </span>
                          )}
                        </div>
                        <div className="flex flex-col sm:flex-row sm:flex-wrap gap-2 pt-4 border-t border-border">
                          {contactUnlocked && phone && (
                            <Button asChild size="sm" className="rounded-full shadow-brand" onClick={() => handleContact(response, 'phone')}>
                              <a href={`tel:${phone}`} aria-label={t('Ring {name}', { name: company || t('verkstaden') })}><Phone className="h-4 w-4 mr-1.5" /> {t('Ring')}</a>
                            </Button>
                          )}
                          {contactUnlocked && email && (
                            <Button asChild size="sm" variant="outline" className="rounded-full border-2" onClick={() => handleContact(response, 'email')}>
                              <a href={`mailto:${email}?subject=${mailSubject(company)}`} aria-label={t('Mejla {name}', { name: company || t('verkstaden') })}><Mail className="h-4 w-4 mr-1.5" /> {t('Mejla')}</a>
                            </Button>
                          )}
                          {contactUnlocked && website && (
                            <Button asChild size="sm" variant="outline" className="rounded-full border-2" onClick={() => handleContact(response, 'website')}>
                              <a href={website} target="_blank" rel="noreferrer" aria-label={t('Öppna webbplatsen för {name}', { name: company || t('verkstaden') })}><ExternalLink className="h-4 w-4 mr-1.5" /> {t('Webbplats')}</a>
                            </Button>
                          )}
                          {isWinner && !contactUnlocked && (
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-3 py-1.5 text-xs text-muted-foreground">
                              <Clock3 className="h-3.5 w-3.5" /> {t('Verkstaden har meddelats och hör av sig så snart uppdraget är aktiverat.')}
                            </span>
                          )}
                          {!hasWinner && request.admin_status === 'approved' && request.status !== 'expired' && request.status !== 'choice_expired' && response.status === 'sent' && (
                            confirmingId === response.id ? (
                              <span className="flex w-full flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2 rounded-2xl bg-[hsl(var(--brand-mint)/0.1)] px-3 py-3">
                                <span className="text-sm font-medium">{t('Valet är slutgiltigt. Gå vidare med {name}?', { name: company || t('verkstaden') })}</span>
                                <Button className="w-full sm:w-auto rounded-full shadow-brand font-semibold" disabled={selectingId === response.id} onClick={() => pickWinner(response)}>
                                  {selectingId === response.id ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <CheckCircle2 className="h-4 w-4 mr-1.5" />}
                                  {t('Ja, välj verkstaden')}
                                </Button>
                                <Button variant="ghost" className="w-full sm:w-auto rounded-full" disabled={selectingId === response.id} onClick={() => setConfirmingId(null)}>
                                  {t('Avbryt')}
                                </Button>
                              </span>
                            ) : (
                              <Button className="w-full sm:w-auto rounded-full shadow-brand font-semibold" disabled={Boolean(selectingId)} onClick={() => setConfirmingId(response.id)}>
                                <CheckCircle2 className="h-4 w-4 mr-1.5" /> {t('Välj denna verkstad')}
                              </Button>
                            )
                          )}
                        </div>
                      </article>
                    </motion.li>
                  )
                })}
                </ol>
              </>
            )}

            {responses.length > 0 && (
              <div className="mt-6">
                <QuoteDisclaimer variant="customer" />
              </div>
            )}
          </>
        )}
      </main>
      <CykelFooter />
    </div>
  )
}

export default CustomerResponses
