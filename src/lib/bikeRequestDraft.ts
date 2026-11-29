import { makeDefaultBikeRequest, resolveWizardCity, type BikeRequestCity, type BikeRequestFormState } from './bikeRequestForm'

const KEY = 'cykelhjalpen_request_draft_v4'
const LEGACY_KEY = 'cykelhjalpen_request_draft_v3'

function readSaved(storage: 'sessionStorage' | 'localStorage', key: string): Partial<BikeRequestFormState> | null {
  try {
    const value: unknown = JSON.parse(window[storage].getItem(key) || 'null')
    if (!value || typeof value !== 'object') return null
    const defaults = makeDefaultBikeRequest()
    return Object.fromEntries(Object.entries(value).filter(([field, entry]) =>
      Object.prototype.hasOwnProperty.call(defaults, field) && typeof entry === typeof defaults[field as keyof BikeRequestFormState],
    ))
  } catch {
    return null
  }
}

export function readRequestDraft(requestedCity: BikeRequestCity | null): BikeRequestFormState {
  const draft = readSaved('sessionStorage', KEY) ?? readSaved('localStorage', LEGACY_KEY) ?? {}
  const city = resolveWizardCity(requestedCity, draft.city)
  const changedCity = requestedCity && city !== draft.city
  return {
    ...makeDefaultBikeRequest(), ...draft, city,
    area: changedCity ? '' : draft.area ?? '',
    postcode: changedCity ? '' : draft.postcode ?? '',
    consent: false, reminder_opt_in: false,
  }
}

export function saveRequestDraft(form: BikeRequestFormState) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ ...form, consent: false, reminder_opt_in: false }))
  } catch { return /* The form still works in memory when storage is unavailable. */ }
  try { localStorage.removeItem(LEGACY_KEY) } catch { /* Storage may be blocked separately. */ }
}

export function clearRequestDraft() {
  try { sessionStorage.removeItem(KEY) } catch { /* Storage is optional. */ }
  try { localStorage.removeItem(LEGACY_KEY) } catch { /* Includes drafts from older versions. */ }
}
