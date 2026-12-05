import { sendAnalyticsEvent } from '@/lib/ga4Runtime'
import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/integrations/supabase/client'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Bike, ArrowRight, ArrowLeft, Check, Info, Loader2, ShieldCheck, Clock3, Users, Camera, MapPin, type LucideIcon } from 'lucide-react'
import CykelNavbar from '@/components/cykelhjalpen/CykelNavbar'
import CykelFooter from '@/components/cykelhjalpen/CykelFooter'
import BikeRequestStepContent, {
  BIKE_TYPE_ICONS,
  REPAIR_CATEGORY_ICONS,
  URGENCY_ICONS,
} from '@/components/cykelhjalpen/BikeRequestStepContent'
import { Helmet } from 'react-helmet-async'
import { usePageSeo } from '@/i18n/usePageSeo'
import { trackClick } from '@/hooks/usePageTracking'
import { trackEvent } from '@/lib/analytics'
import { trackAdsConversion } from '@/lib/googleAds'
import { CYKEL_CITIES, SERVICE_CITIES, resolveCykelCityParam } from '@/lib/cykelCities'
import { getV2CityConfig } from '@/lib/v2/cities'
import { isV2FlagOn } from '@/lib/v2/flags'
import { v2CityStateNotice } from '@/lib/v2/cityMessaging'
import {
  BIKE_REQUEST_STEPS,
  BIKE_TYPES,
  REPAIR_CATEGORIES,
  URGENCY_OPTIONS,
  makeBikeRequestSchema,
  requestStepForField,
  type BikeRequestFormState,
} from '@/lib/bikeRequestForm'
import { useT, useLanguage } from '@/lib/i18n'
import { getFunctionErrorMessage } from '@/lib/functionErrors'
import { formServiceUnavailable, useTurnstileSiteKey } from '@/hooks/useTurnstileSiteKey'
import ServiceConnectionError from '@/components/ServiceConnectionError'

import { clearRequestDraft, readRequestDraft, saveRequestDraft } from '@/lib/bikeRequestDraft'

const FIELD_IDS: Record<string, string> = {
  bike_type: 'bike-type-first', repair_category: 'category-first', description: 'desc',
  city: 'request-city', urgency: 'urgency-first', area: 'area', postcode: 'postcode',
  can_drop_off: 'drop', customer_name: 'name', customer_phone: 'phone',
  customer_email: 'email', consent: 'customer-terms',
}

/** V1 display name → ascii slug (for the v2 city-config lookup). */
const CYKEL_CITY_SLUGS: Record<string, string> = Object.fromEntries(
  SERVICE_CITIES.map((city) => [city.name, city.slug]),
)

const trackGoogleEvent = (eventName: string, parameters: Record<string, unknown> = {}) => {
  sendAnalyticsEvent(eventName, { props: parameters })
}

const STEP_HINTS_SV = ['Berätta om cykeln', 'Vad är fel?', 'Var finns den?', 'Vem skickar?']

interface SummaryRow {
  key: string
  label: string
  value: string
  filled: boolean
  icon: LucideIcon
  targetStep: number
}

const BikeRequestWizard = () => {
  const t = useT()
  const pageSeo = usePageSeo('/skicka-arende')
  const { lang } = useLanguage()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const requestedCity = resolveCykelCityParam(searchParams.get('stad'))
  const [showValidation, setShowValidation] = useState(false)
  const titleRef = useRef<HTMLHeadingElement>(null)
  const submitLock = useRef(false)
  const [submitting, setSubmitting] = useState(false)
  const [files, setFiles] = useState<File[]>([])
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null)
  const [turnstileResetKey, setTurnstileResetKey] = useState(0)
  const siteKeyQuery = useTurnstileSiteKey()
  const autoAdvanceRef = useRef<number | null>(null)

  // Förifyllning via länk: /skicka-arende?problem=Bromsar&cykel=Elcykel&stad=Lund
  const normalizeValue = (input: string) => input.toLowerCase().replace(/[^a-z0-9åäö]/g, '')
  const matchParam = (value: string | null, options: readonly string[]) => {
    if (!value) return ''
    const target = normalizeValue(value)
    if (!target) return ''
    return options.find((option) => normalizeValue(option).startsWith(target)) || ''
  }
  const prefillBikeType = matchParam(searchParams.get('cykel'), BIKE_TYPES)
  const prefillCategory = matchParam(searchParams.get('problem'), REPAIR_CATEGORIES)

  const [form, setForm] = useState<BikeRequestFormState>(() => {
    const base = readRequestDraft(requestedCity)
    return {
      ...base,
      bike_type: prefillBikeType || base.bike_type,
      repair_category: prefillCategory || base.repair_category,
    }
  })

  // Hoppa direkt till första ofullständiga steget när valen redan är gjorda via länk.
  const [step, setStep] = useState(() => (prefillBikeType ? 1 : 0))

  const STEP_HINTS = STEP_HINTS_SV.map((hint) => t(hint))
  const stepLabels = BIKE_REQUEST_STEPS.map((label) => t(label))
  const validation = useMemo(() => makeBikeRequestSchema(t).safeParse(form), [t, form])
  const issues = validation.success ? [] : validation.error.issues
  const stepIssue = issues.find(issue => requestStepForField(issue.path[0]) === step)
  const invalidField = showValidation && stepIssue ? String(stepIssue.path[0]) : undefined

  const { data: stats } = useQuery({
    queryKey: ['cykel-public-stats'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_cykel_public_stats')
      if (error) throw error
      return data as unknown as { workshops: number; requests: number; responses: number }
    },
    staleTime: 5 * 60 * 1000,
    retry: false,
  })

  // V2 city-state messaging (flag v2.liquidity.city_state_messaging, OFF by
  // default): honest per-state note for the selected city — e.g.
  // SUPPLY_BUILDING cities say "vi bygger upp verkstadstätheten här".
  const selectedCitySlug = CYKEL_CITY_SLUGS[form.city] ?? null
  const { data: cityNotice } = useQuery({
    queryKey: ['v2-city-state-notice', selectedCitySlug, lang],
    enabled: Boolean(selectedCitySlug),
    staleTime: 60 * 1000,
    retry: false,
    queryFn: async () => {
      const isExpansionCity = !CYKEL_CITIES.some((city) => city.slug === selectedCitySlug)
      const messagingEnabled = await isV2FlagOn('v2.liquidity.city_state_messaging')
      if (!messagingEnabled && !isExpansionCity) return null
      const config = await getV2CityConfig(selectedCitySlug!) ?? (isExpansionCity ? {
        city_name: SERVICE_CITIES.find((city) => city.slug === selectedCitySlug)!.name,
        state: 'SUPPLY_BUILDING',
        demand_open: true,
      } : null)
      return v2CityStateNotice(config, lang === 'en' ? 'en' : 'sv')
    },
  })

  const imagePreviews = useMemo(
    () => files.map((file) => ({ file, url: URL.createObjectURL(file) })),
    [files],
  )

  const handleTurnstileVerify = useCallback((token: string) => setTurnstileToken(token), [])
  const handleTurnstileExpire = useCallback(() => setTurnstileToken(null), [])
  const removeFile = useCallback((target: File) => {
    setFiles((current) => current.filter((file) => file !== target))
  }, [])

  const initialCity = useRef(form.city)
  useEffect(() => {
    trackClick('bike_request_started', 'Skicka cykelärende', { city: initialCity.current })
    trackGoogleEvent('begin_checkout', { item_name: 'Cykelärende', city: initialCity.current })
    trackEvent('Repair Request Started', { city: initialCity.current, source: 'wizard' })
  }, [])

  useEffect(() => {
    saveRequestDraft(form)
  }, [form])

  useEffect(() => () => imagePreviews.forEach((preview) => URL.revokeObjectURL(preview.url)), [imagePreviews])

  useEffect(() => () => {
    if (autoAdvanceRef.current) window.clearTimeout(autoAdvanceRef.current)
  }, [])

  const update = <K extends keyof BikeRequestFormState>(key: K, value: BikeRequestFormState[K]) => {
    setForm((current) => key === 'city' && value !== current.city
      ? { ...current, city: value as BikeRequestFormState['city'], area: '', postcode: '' }
      : { ...current, [key]: value })
  }

  const goToStep = (target: number) => {
    if (submitLock.current) return
    if (autoAdvanceRef.current) window.clearTimeout(autoAdvanceRef.current)
    const firstInvalidStep = issues.length ? requestStepForField(issues[0].path[0]) : -1
    const next = target > step && firstInvalidStep >= 0 ? Math.min(target, firstInvalidStep) : target
    setShowValidation(next < target)
    setStep(next)
    titleRef.current?.focus({ preventScroll: true })
    window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }

  const showIssue = (issue: (typeof issues)[number]) => {
    setShowValidation(true)
    setStep(requestStepForField(issue.path[0]))
    window.requestAnimationFrame(() => document.getElementById(FIELD_IDS[String(issue.path[0])])?.focus())
  }

  const goNext = () => {
    if (stepIssue) return showIssue(stepIssue)
    trackClick('bike_request_step_completed', BIKE_REQUEST_STEPS[step], { step: step + 1, city: form.city })
    goToStep(step + 1)
  }

  const handleBikeTypeSelect = (type: string) => {
    update('bike_type', type)
    trackClick('bike_request_step_completed', BIKE_REQUEST_STEPS[0], { step: 1, city: form.city })
    if (autoAdvanceRef.current) window.clearTimeout(autoAdvanceRef.current)
    autoAdvanceRef.current = window.setTimeout(() => {
      setShowValidation(false)
      setStep(1)
      titleRef.current?.focus({ preventScroll: true })
      window.scrollTo({ top: 0, behavior: 'auto' })
    }, 380)
  }

  const handleFiles = (event: ChangeEvent<HTMLInputElement>) => {
    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp']
    const maxSize = 5 * 1024 * 1024
    const selected = Array.from(event.target.files || [])
    const valid = [...files]
    let overLimit = false

    for (const file of selected) {
      if (!allowedTypes.includes(file.type)) {
        toast.error(t('{name}: endast JPEG, PNG eller WebP tillåts', { name: file.name }))
      } else if (file.size > maxSize) {
        toast.error(t('{name}: filen är större än fem MB', { name: file.name }))
      } else if (!valid.some((existing) => existing.name === file.name && existing.size === file.size)) {
        if (valid.length < 4) valid.push(file)
        else overLimit = true
      }
    }

    if (overLimit) toast.info(t('Du kan bifoga högst fyra bilder.'))
    setFiles(valid)
    event.target.value = ''
  }

  const uploadImages = async (requestId: string, viewToken: string) => {
    const results = await Promise.allSettled(files.map(async (file) => {
      const body = new FormData()
      body.append('request_id', requestId)
      body.append('view_token', viewToken)
      body.append('file', file)

      const { data, error } = await supabase.functions.invoke('upload-bike-image', { body })
      return error || !data?.success ? file.name : null
    }))
    return results.filter(result => result.status === 'rejected' || result.value !== null).length
  }


  const submit = async () => {
    if (submitLock.current) return
    const parsed = validation
    if (!parsed.success) {
      showIssue(parsed.error.issues[0])
      return
    }
    if (!turnstileToken) {
      toast.error(t('Bekräfta säkerhetskontrollen innan du skickar'))
      return
    }

    submitLock.current = true
    setSubmitting(true)
    trackClick('bike_request_submit_clicked', 'Skicka gratis', {
      bike_type: parsed.data.bike_type,
      repair_category: parsed.data.repair_category,
      city: parsed.data.city,
      has_images: files.length > 0,
    })

    let accepted: { id: string; view_token: string; admin_status?: string; auto_approved?: boolean }
    try {
      const { data: request, error } = await supabase.functions.invoke('submit-bike-request', {
        body: {
          bike_type: parsed.data.bike_type,
          repair_category: parsed.data.repair_category,
          description: parsed.data.description,
          area: parsed.data.area || null,
          postcode: parsed.data.postcode || null,
          urgency: parsed.data.urgency,
          can_drop_off: parsed.data.can_drop_off,
          wants_pickup: parsed.data.wants_pickup,
          customer_name: parsed.data.customer_name,
          customer_email: parsed.data.customer_email,
          customer_phone: parsed.data.customer_phone || null,
          city: parsed.data.city,
          customer_language: lang,
          terms_accepted: parsed.data.consent,
          reminder_opt_in: parsed.data.reminder_opt_in === true,
          turnstile_token: turnstileToken,
        },
      })

      if (error) throw new Error(await getFunctionErrorMessage(error, t('Kunde inte skicka ärendet')))
      if (!request?.id || !request?.view_token) throw new Error(request?.error || t('Kunde inte skapa ärendet'))

      accepted = request
    } catch (error) {
      submitLock.current = false
      setSubmitting(false)
      setTurnstileToken(null)
      setTurnstileResetKey((current) => current + 1)
      trackClick('bike_request_submission_failed', 'Skicka gratis', { step: step + 1, city: form.city })
      toast.error((error as Error)?.message || t('Något gick fel. Försök igen.'))
      return
    }

    const failedUploads = await uploadImages(accepted.id, accepted.view_token)
    clearRequestDraft()
    navigate(`/mitt-arende/${encodeURIComponent(accepted.view_token)}`, { replace: true })
    toast.success(accepted.admin_status === 'approved' || accepted.auto_approved
      ? t('Ditt ärende i {city} är publicerat.', { city: parsed.data.city })
      : t('Tack! Ärendet i {city} är mottaget och granskas innan det skickas till verkstäder.', { city: parsed.data.city }))
    if (failedUploads) toast.error(t('{count} bilder kunde inte laddas upp. Själva ärendet är ändå mottaget.', { count: failedUploads }))
    trackClick('bike_request_submitted', 'Skicka ärende', {
      bike_type: parsed.data.bike_type,
      repair_category: parsed.data.repair_category,
      city: parsed.data.city,
      has_images: files.length > 0,
    })
    trackGoogleEvent('generate_lead', { currency: 'SEK', value: 0, lead_type: 'bike_repair_request', city: parsed.data.city })
    trackEvent('Repair Request Submitted', { city: parsed.data.city, bike_type: parsed.data.bike_type })
    trackAdsConversion('request_submitted')
  }

  const urgencyLabel = URGENCY_OPTIONS.find((option) => option.value === form.urgency)?.label
  const urgencyLabelText = urgencyLabel ? t(urgencyLabel) : ''

  const summaryRows: SummaryRow[] = [
    {
      key: 'bike',
      label: t('Cykel'),
      value: t(form.bike_type),
      filled: Boolean(form.bike_type),
      icon: BIKE_TYPE_ICONS[form.bike_type] || Bike,
      targetStep: 0,
    },
    {
      key: 'problem',
      label: t('Problem'),
      value: t(form.repair_category),
      filled: Boolean(form.repair_category),
      icon: REPAIR_CATEGORY_ICONS[form.repair_category] || REPAIR_CATEGORY_ICONS['Annat'],
      targetStep: 1,
    },
    {
      key: 'images',
      label: t('Bilder'),
      value: files.length > 0 ? t('{count} {word}', { count: files.length, word: files.length === 1 ? t('bild') : t('bilder') }) : '',
      filled: files.length > 0,
      icon: Camera,
      targetStep: 1,
    },
    {
      key: 'city',
      label: t('Stad'),
      value: form.city,
      filled: Boolean(form.city),
      icon: MapPin,
      targetStep: 2,
    },
    {
      key: 'urgency',
      label: t('Tid'),
      value: urgencyLabelText,
      filled: Boolean(form.urgency),
      icon: URGENCY_ICONS[form.urgency] || Clock3,
      targetStep: 2,
    },
  ]

  const filledSummaryRows = summaryRows.filter((row) => row.filled)

  return (
    <div className="min-h-screen bg-background">
      <Helmet>
        <title>{t('Få pris på cykelreparation | Cykelhjälpen')}</title>
        <meta name="description" content={t('Beskriv ditt cykelproblem och jämför lokala prisförslag i Linköping, Norrköping, Uppsala eller Lund. Gratis och utan konto.')} />
        <meta name="robots" content="index, follow, max-image-preview:large" />
        <link rel="canonical" href={pageSeo.canonical} />
        <meta property="og:type" content="website" />
        <meta property="og:title" content={t('Få pris på cykelreparation | Cykelhjälpen')} />
        <meta property="og:description" content={t('Beskriv cykelproblemet och jämför lokala prisförslag. Gratis och utan konto.')} />
        <meta property="og:url" content={pageSeo.canonical} />
        <meta property="og:image" content="https://cykelhjalpen.se/og/skicka-arende.jpg" />
        <meta name="twitter:card" content="summary_large_image" />
      </Helmet>

      <CykelNavbar />
      <main className="container mx-auto px-4 py-8 md:py-12 max-w-6xl">
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
          <div className="flex items-center gap-3 mb-3">
            <div className="sticker bg-brand-sun p-2 rounded-xl"><Bike className="h-5 w-5" /></div>
            <div>
              <h1 ref={titleRef} tabIndex={-1} className="font-display text-3xl md:text-4xl">{t('Få pris på cykelreparation')}</h1>
              <p className="text-sm text-muted-foreground">{STEP_HINTS[step]}</p>
            </div>
          </div>

          {siteKeyQuery.isError && !siteKeyQuery.data && step < BIKE_REQUEST_STEPS.length - 1 && (
            <div className="my-4">
              <ServiceConnectionError message={formServiceUnavailable} onRetry={() => void siteKeyQuery.refetch()} />
            </div>
          )}
          <div className="mb-8 flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground">
            <span className="inline-flex items-center gap-1.5"><ShieldCheck className="h-4 w-4 text-primary" /> {t('Gratis och utan konto')}</span>
            <span className="inline-flex items-center gap-1.5"><Clock3 className="h-4 w-4 text-primary" /> {t('Tar cirka två minuter')}</span>
          </div>

          {/* Stepper */}
          <nav aria-label={t('Steg {n} av {total}', { n: step + 1, total: BIKE_REQUEST_STEPS.length })} className="mb-8">
            <ol className="flex items-center gap-2 sm:gap-3">
              {stepLabels.map((label, index) => {
                const done = index < step
                const active = index === step
                return (
                  <li key={label} className="flex flex-1 items-center gap-2 sm:gap-3">
                    <button
                      type="button"
                      onClick={() => done && goToStep(index)}
                      aria-label={label}
                      disabled={submitting || (!done && !active)}
                      aria-current={active ? 'step' : undefined}
                      className={`flex items-center gap-2 ${done ? 'cursor-pointer' : 'cursor-default'}`}
                    >
                      <span
                        className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 text-sm font-semibold transition-all ${
                          done
                            ? 'border-foreground bg-[hsl(var(--brand-mint))] text-white shadow-[2px_2px_0_hsl(var(--ink))]'
                            : active
                              ? 'border-foreground bg-primary text-primary-foreground shadow-[2px_2px_0_hsl(var(--ink))]'
                              : 'border-border bg-muted text-muted-foreground'
                        }`}
                      >
                        {done ? <Check className="h-4 w-4" strokeWidth={3} /> : index + 1}
                      </span>
                      <span
                        className={`hidden md:block text-sm font-medium ${
                          active ? 'text-foreground' : done ? 'text-foreground/70' : 'text-muted-foreground'
                        }`}
                      >
                        {label}
                      </span>
                    </button>
                    {index < stepLabels.length - 1 && (
                      <span className="relative h-1 flex-1 overflow-hidden rounded-full bg-muted">
                        <motion.span
                          className="absolute inset-y-0 left-0 rounded-full bg-[hsl(var(--brand-mint))]"
                          initial={false}
                          animate={{ width: done || active ? '100%' : '0%' }}
                          transition={{ duration: 0.4, ease: 'easeOut' }}
                        />
                      </span>
                    )}
                  </li>
                )
              })}
            </ol>
          </nav>

          {/* Kompakt sammanfattning (mobil) */}
          {filledSummaryRows.length > 0 && (
            <div className="mb-5 flex gap-2 overflow-x-auto pb-1 lg:hidden" aria-label={t('Dina val hittills')}>
              {filledSummaryRows.map(({ key, label, value, icon: Icon, targetStep }) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => goToStep(targetStep)}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-full border-2 border-foreground bg-card px-3 py-1.5 text-xs font-medium shadow-[2px_2px_0_hsl(var(--ink))]"
                >
                  <Icon className="h-3.5 w-3.5 text-primary" />
                  <span className="text-muted-foreground">{label}:</span> {value}
                </button>
              ))}
            </div>
          )}

          <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
            <div>
              <div className="sticker bg-card rounded-3xl p-6 md:p-8">
                <BikeRequestStepContent
                  step={step}
                  form={form}
                  invalidField={invalidField}
                  files={files}
                  imagePreviews={imagePreviews}
                  turnstileResetKey={turnstileResetKey}
                  update={update}
                  setStep={goToStep}
                  onFiles={handleFiles}
                  onRemoveFile={removeFile}
                  onTurnstileVerify={handleTurnstileVerify}
                  onTurnstileExpire={handleTurnstileExpire}
                  onBikeTypeSelect={handleBikeTypeSelect}
                />
              </div>

              {cityNotice && (
                <div
                  role="status"
                  className={`mt-5 flex items-start gap-3 rounded-2xl border-2 p-4 text-sm ${
                    cityNotice.tone === 'warning'
                      ? 'border-amber-300 bg-amber-50 text-amber-900'
                      : 'border-border bg-muted/60 text-foreground'
                  }`}
                >
                  <Info className="h-4 w-4 mt-0.5 shrink-0 text-primary" />
                  <div>
                    <p className="font-semibold">{cityNotice.title}</p>
                    <p className={cityNotice.tone === 'warning' ? 'text-amber-800' : 'text-muted-foreground'}>{cityNotice.body}</p>
                  </div>
                </div>
              )}

              {step === BIKE_REQUEST_STEPS.length - 1 && stats && Number(stats.workshops) >= 3 && (
                <div className="mt-5 flex items-start gap-2 text-sm text-muted-foreground">
                  <Users className="h-4 w-4 mt-0.5 text-primary shrink-0" />
                  <p>
                    {t('{n} godkända verkstäder är anslutna till Cykelhjälpen.', { n: stats.workshops })}
                  </p>
                </div>
              )}

              {invalidField && stepIssue && (
                <p id="request-validation" role="alert" className="mt-4 rounded-xl border border-destructive/40 bg-card px-4 py-3 text-sm font-medium text-destructive">
                  {stepIssue.message}
                </p>
              )}
              <div data-bottom-bar className="flex justify-between gap-3 mt-6 sticky bottom-3 z-10 rounded-2xl bg-background/95 backdrop-blur p-2 border-2 border-border shadow-md lg:static lg:bg-transparent lg:border-0 lg:shadow-none lg:p-0">
                <Button variant="outline" onClick={() => goToStep(step - 1)} disabled={step === 0 || submitting} className="rounded-xl border-2">
                  <ArrowLeft className="h-4 w-4 mr-1" /> {t('Tillbaka')}
                </Button>
                {step < BIKE_REQUEST_STEPS.length - 1 ? (
                  <Button onClick={goNext} disabled={submitting} className="min-w-32 rounded-xl shadow-brand">
                    {t('Fortsätt')} <ArrowRight className="h-4 w-4 ml-1" />
                  </Button>
                ) : (
                  <Button
                    onClick={submit}
                    disabled={submitting || !turnstileToken}
                    className="cta-playful bg-accent text-accent-foreground hover:bg-accent/90 min-w-44 rounded-xl h-11 text-base"
                  >
                    {submitting ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Check className="h-4 w-4 mr-2" />}
                    {submitting ? t('Skickar…') : t('Skicka gratis')}
                  </Button>
                )}
              </div>
            </div>

            {/* Live-sammanfattning (desktop) */}
            <aside className="hidden lg:block">
              <div className="sticky top-24 sticker rounded-3xl bg-card p-6">
                <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground font-semibold mb-4">{t('Din förfrågan')}</p>
                <ul className="space-y-1">
                  {summaryRows.map(({ key, label, value, filled, icon: Icon, targetStep }) => (
                    <li key={key}>
                      <button
                        type="button"
                        onClick={() => goToStep(targetStep)}
                        className="group flex w-full items-center gap-3 rounded-xl px-2 py-2.5 text-left transition hover:bg-muted"
                      >
                        <span
                          className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 transition-colors ${
                            filled ? 'border-foreground bg-primary/10 text-primary' : 'border-dashed border-border text-muted-foreground'
                          }`}
                        >
                          <Icon className="h-4 w-4" />
                        </span>
                        <span className="min-w-0">
                          <span className="block text-xs text-muted-foreground">{label}</span>
                          <span className={`block truncate text-sm font-medium ${filled ? 'text-foreground group-hover:underline' : 'italic text-muted-foreground'}`}>
                            {filled ? value : t('Ej valt ännu')}
                          </span>
                        </span>
                        {filled && <Check className="ml-auto h-4 w-4 shrink-0 text-[hsl(var(--brand-mint))]" strokeWidth={3} />}
                      </button>
                    </li>
                  ))}
                </ul>
                <div className="mt-5 rounded-2xl bg-muted/60 p-4 text-xs leading-relaxed text-muted-foreground">
                  <ShieldCheck className="mb-2 h-4 w-4 text-primary" />
                  {t('Granskade verkstäder kan läsa din felbeskrivning. Du bestämmer om du vill gå vidare med ett prisförslag.')}
                </div>
              </div>
            </aside>
          </div>

        </motion.div>
      </main>
      <CykelFooter />
    </div>
  )
}

export default BikeRequestWizard
