// 24h-after-latest-quote rule for has_offers nudges.
// Keep in sync with src/lib/customerChoiceCopy.ts (isHasOffersNudgeDue).

export const HAS_OFFERS_NUDGE_HOURS = 24

export const isHasOffersNudgeDue = (
  latestQuoteAt: Date | string | null | undefined,
  now: Date = new Date(),
  minHours: number = HAS_OFFERS_NUDGE_HOURS,
): boolean => {
  if (latestQuoteAt == null) return false
  const quoteMs = typeof latestQuoteAt === 'string'
    ? new Date(latestQuoteAt).getTime()
    : latestQuoteAt.getTime()
  if (!Number.isFinite(quoteMs)) return false
  return (now.getTime() - quoteMs) >= minHours * 60 * 60 * 1000
}

// A has_offers request closes five days after it was posted, so a newer quote
// is never older than that. The cap keeps a stale row from getting a nudge.
export const HAS_OFFERS_NUDGE_MAX_HOURS = 5 * 24

export const isHasOffersNudgeStale = (
  latestQuoteAt: Date | string | null | undefined,
  now: Date = new Date(),
  maxHours: number = HAS_OFFERS_NUDGE_MAX_HOURS,
): boolean => {
  if (latestQuoteAt == null) return true
  const quoteMs = typeof latestQuoteAt === 'string'
    ? new Date(latestQuoteAt).getTime()
    : latestQuoteAt.getTime()
  if (!Number.isFinite(quoteMs)) return true
  return (now.getTime() - quoteMs) > maxHours * 60 * 60 * 1000
}

// Cadence after a request has closed for quotes (bike-choice-reminders).
// The customer has CHOICE_WINDOW_DAYS days to choose. Each step has a window,
// so a run that comes late – or the first run against old requests – does not
// send every message at once:
//
//   ready_sms       day 0–2   quotes are ready
//   reminder_email  day 2–5   reminder with days left
//   last_call_sms   day 4–5   quotes expire tomorrow
//   expire          day 5+    status choice_expired
//   expired_email   day 5–7   only when the request expires on time

export const CHOICE_WINDOW_DAYS = 5
export const EXPIRED_EMAIL_GRACE_DAYS = 2

export type ChoiceStep = 'ready_sms' | 'reminder_email' | 'last_call_sms' | 'expire' | 'expired_email'

export const dueChoiceSteps = (
  ageDays: number,
  windowDays: number = CHOICE_WINDOW_DAYS,
): Set<ChoiceStep> => {
  const steps = new Set<ChoiceStep>()
  if (!Number.isFinite(ageDays) || ageDays < 0) return steps
  if (ageDays < 2) steps.add('ready_sms')
  if (ageDays >= 2 && ageDays < windowDays) steps.add('reminder_email')
  if (ageDays >= windowDays - 1 && ageDays < windowDays) steps.add('last_call_sms')
  if (ageDays >= windowDays) steps.add('expire')
  if (ageDays >= windowDays && ageDays < windowDays + EXPIRED_EMAIL_GRACE_DAYS) steps.add('expired_email')
  return steps
}
