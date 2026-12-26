import {
  BIKE_REQUEST_STEPS, bikeRequestSchema, makeDefaultBikeRequest, requestStepForField,
  resolveWizardCity, type BikeRequestCity, type BikeRequestFormState,
} from './bikeRequestForm'

export interface RequestPrefill {
  city?: BikeRequestCity | null
  bikeType?: string
  category?: string
}

const KEY = 'cykelhjalpen_request_draft_v4'
const LEGACY_KEY = 'cykelhjalpen_request_draft_v3'

function readSaved(storage: 'sessionStorage' | 'localStorage', key: string) {
  try {
    const value: unknown = JSON.parse(window[storage].getItem(key) || 'null')
    if (!value || typeof value !== 'object' || Array.isArray(value)) return null
    const defaults = makeDefaultBikeRequest()
    const data = value as Record<string, unknown>
    const fields: Partial<BikeRequestFormState> = Object.fromEntries(Object.entries(data).filter(([field, entry]) =>
      Object.prototype.hasOwnProperty.call(defaults, field) && typeof entry === typeof defaults[field as keyof BikeRequestFormState],
    ))
    const step = typeof data.step === 'number' && Number.isInteger(data.step)
      && data.step >= 0 && data.step < BIKE_REQUEST_STEPS.length ? data.step : 0
    const prefill = data.prefill && typeof data.prefill === 'object'
      ? data.prefill as Record<string, unknown> : {}
    return { fields, step, hadPhotos: data.hadPhotos === true, prefill }
  } catch {
    return null
  }
}

export function readRequestDraft(prefill: RequestPrefill = {}) {
  const currentDraft = readSaved('sessionStorage', KEY)
  const saved = currentDraft ?? readSaved('localStorage', LEGACY_KEY)
  const fields = saved?.fields ?? {}
  // Reopening the same link must retain edits the cyclist made after arriving.
  const previous = saved?.prefill
  // A city suggestion alone must not replace the cyclist’s own location.
  // Legacy drafts and explicit bike + repair links keep the old reset behavior.
  const savedCity = resolveWizardCity(null, fields.city)
  const repairLink = Boolean(prefill.bikeType && prefill.category)
  const keepCity = currentDraft && !repairLink && savedCity
    && (savedCity !== previous?.city || fields.area?.trim() || fields.postcode?.trim())
  const requestedCity = !keepCity && prefill.city !== previous?.city ? prefill.city : null
  const bikeType = prefill.bikeType !== previous?.bikeType ? prefill.bikeType : ''
  const category = prefill.category !== previous?.category ? prefill.category : ''
  const city = resolveWizardCity(requestedCity, fields.city)
  const changedCity = Boolean(requestedCity && city !== fields.city)
  const form: BikeRequestFormState = {
    ...makeDefaultBikeRequest(), ...fields, city,
    bike_type: bikeType || fields.bike_type || '',
    repair_category: category || fields.repair_category || '',
    area: changedCity ? '' : fields.area ?? '',
    postcode: changedCity ? '' : fields.postcode ?? '',
    consent: false, reminder_opt_in: false,
  }

  let step = Math.max(saved?.step ?? 0, bikeType ? 1 : 0)
  // Files cannot be restored from browser storage. Revisit the photo field
  // before sending, or when a link changes the bike/problem being described.
  if (saved?.hadPhotos || (bikeType && bikeType !== fields.bike_type) || (category && category !== fields.repair_category)) {
    step = Math.min(step, 1)
  }
  if (changedCity) step = Math.min(step, 2)
  const validation = bikeRequestSchema.safeParse(form)
  if (!validation.success) step = Math.min(step, requestStepForField(validation.error.issues[0].path[0]))
  return { form, step, hadPhotos: saved?.hadPhotos === true }
}

export function saveRequestDraft(form: BikeRequestFormState, step: number, hadPhotos: boolean, prefill: RequestPrefill = {}) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ ...form, step, hadPhotos, prefill, consent: false, reminder_opt_in: false }))
  } catch { return /* The form still works in memory when storage is unavailable. */ }
  try { localStorage.removeItem(LEGACY_KEY) } catch { /* Storage may be blocked separately. */ }
}

export function clearRequestDraft() {
  try { sessionStorage.removeItem(KEY) } catch { /* Storage is optional. */ }
  try { localStorage.removeItem(LEGACY_KEY) } catch { /* Includes drafts from older versions. */ }
}
