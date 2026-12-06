// First-touch attribution capture (V2 extension, S6 data-moat).
//
// V1 kept attribution in sessionStorage only → email-driven return visits in a
// new tab/session were unattributed (dim02 §8). V2 additionally persists the
// FIRST-touch attribution in localStorage so UTM survives across the whole
// funnel (submit → lifecycle email → return visit days later → winner pick).
//
// Consent: this module is only called from consent-gated tracking code
// (usePageTracking runs captureAttribution only when hasMarketingConsent()).
// Storage here is first-party and holds no PII — UTM params, landing path,
// referrer origin only.
//
// Pure logic with injected storage so it is unit-testable (attribution.test.ts).

import { PERSONAL_LINK_PREFIXES, withoutEnglishPrefix } from './personalRoutes'

export const ATTRIBUTION_SESSION_KEY = '_cykel_attribution'
export const ATTRIBUTION_PERSISTENT_KEY = '_cykel_attribution_first'

export const ATTRIBUTION_PARAMS = [
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
  'gclid',
  'fbclid',
  'msclkid',
] as const

export type AttributionParam = (typeof ATTRIBUTION_PARAMS)[number]

export type Attribution = Partial<Record<AttributionParam, string>> & {
  landing_path?: string
  first_referrer?: string
  captured_at?: string
}

export interface AttributionStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

/** Redact token URLs — view_token must never land in attribution (I3). */
export function sanitizeTrackingPath(pathname: string): string {
  const path = (pathname || '/').split(/[?#]/, 1)[0] || '/'
  const route = withoutEnglishPrefix(path).toLowerCase()
  const prefix = PERSONAL_LINK_PREFIXES.find((entry) => route.startsWith(entry + '/'))
  if (prefix) return `${path.toLowerCase().startsWith('/en/') ? '/en' : ''}${prefix}/[redacted]`
  return path.slice(0, 1000)
}

export function sanitizeReferrer(value: string, origin?: string): string | undefined {
  if (!value) return undefined
  try {
    const url = new URL(value)
    if (origin && url.origin === origin) {
      return `${url.origin}${sanitizeTrackingPath(url.pathname)}`
    }
    return url.origin
  } catch {
    return undefined
  }
}

function readKey(storage: AttributionStorage, key: string): Attribution {
  try {
    const value = JSON.parse(storage.getItem(key) || '{}')
    if (!value || typeof value !== 'object') { storage.removeItem(key); return {} }
    const captured = typeof value.captured_at === 'string' ? Date.parse(value.captured_at) : NaN
    if (!Number.isFinite(captured) || captured > Date.now() || Date.now() - captured >= 90 * 86400000) { storage.removeItem(key); return {} }
    // Older clients persisted full personal links. Clean both stores before reuse.
    const path = typeof value.landing_path === 'string' ? sanitizeTrackingPath(value.landing_path) : undefined
    let referrer: string | undefined
    if (typeof value.first_referrer === 'string') {
      const url = new URL(value.first_referrer)
      referrer = url.pathname === '/' ? url.origin : url.origin + sanitizeTrackingPath(url.pathname)
    }
    if (path !== value.landing_path || referrer !== value.first_referrer) {
      const clean = { ...value, landing_path: path, first_referrer: referrer }
      try { storage.setItem(key, JSON.stringify(clean)) } catch { /* storage may be read-only */ }
      return clean
    }
    return value as Attribution
  } catch {
    try { storage.removeItem(key) } catch { /* storage may be unavailable */ }
    return {}
  }
}

/**
 * Read the effective attribution: this session's capture wins; otherwise fall
 * back to the persisted first-touch from an earlier session.
 */
export function readAttribution(
  session: AttributionStorage,
  persistent?: AttributionStorage,
): Attribution {
  const fromSession = readKey(session, ATTRIBUTION_SESSION_KEY)
  if (Object.keys(fromSession).length > 0) return fromSession
  if (!persistent) return {}
  return readKey(persistent, ATTRIBUTION_PERSISTENT_KEY)
}

export interface CaptureAttributionInput {
  search: string
  pathname: string
  referrer?: string
  origin?: string
  now?: Date
}

/**
 * First-touch capture. If this session already has attribution it is kept.
 * The first capture ever seen (session OR persisted) is also written to the
 * persistent store so later sessions keep the original source.
 */
export function captureAttribution(
  input: CaptureAttributionInput,
  session: AttributionStorage,
  persistent?: AttributionStorage,
): Attribution {
  const existing = readAttribution(session, persistent)
  if (Object.keys(existing).length > 0) {
    // Backfill the session copy so trackClick attaches attribution immediately.
    if (Object.keys(readKey(session, ATTRIBUTION_SESSION_KEY)).length === 0) {
      try {
        session.setItem(ATTRIBUTION_SESSION_KEY, JSON.stringify(existing))
      } catch { /* storage full/blocked — attribution is best-effort */ }
    }
    return existing
  }

  const params = new URLSearchParams(input.search)
  const attribution: Attribution = {
    landing_path: sanitizeTrackingPath(input.pathname),
    first_referrer: sanitizeReferrer(input.referrer ?? '', input.origin),
    captured_at: (input.now ?? new Date()).toISOString(),
  }

  for (const key of ATTRIBUTION_PARAMS) {
    const value = params.get(key)?.trim()
    if (value && value.length <= 80 && /^[\p{L}\p{N} _.-]+$/u.test(value)) attribution[key] = value
  }

  try {
    session.setItem(ATTRIBUTION_SESSION_KEY, JSON.stringify(attribution))
  } catch { /* best-effort */ }
  if (persistent) {
    try {
      persistent.setItem(ATTRIBUTION_PERSISTENT_KEY, JSON.stringify(attribution))
    } catch { /* best-effort */ }
  }
  return attribution
}
