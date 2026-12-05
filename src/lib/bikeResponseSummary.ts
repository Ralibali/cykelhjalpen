// Counts and labels for workshop quotes in the admin views.
//
// Since pay-on-win (August 2026) a quote is sent for free and the workshop
// pays only when the customer picks it. So "sent" is the status, not paid:
// a sent quote has paid = false until it wins and is settled.

type QuoteRow = { status?: string | null; paid?: boolean | null; used_free_lead?: boolean | null }

const SENT = new Set(['sent', 'won', 'lost'])
const DRAFT = new Set(['draft', 'pending_payment'])

export function bikeResponseSummary(rows: QuoteRow[] = []) {
  const sent = rows.filter((row) => SENT.has(row.status ?? '')).length
  return {
    sent,
    drafts: rows.filter((row) => DRAFT.has(row.status ?? '') && !row.paid).length,
    won: rows.filter((row) => row.status === 'won').length,
    settled: rows.filter((row) => row.status === 'won' && row.paid === true).length,
    hasReply: sent > 0,
  }
}

export type BikeResponseTone = 'settled' | 'waiting' | 'sent' | 'muted'

export function bikeResponseLabel(row: QuoteRow): { label: string; tone: BikeResponseTone } {
  if (row.status === 'won') {
    if (!row.paid) return { label: 'Vunnen · inväntar betalning', tone: 'waiting' }
    return { label: row.used_free_lead ? 'Vunnen · gratis-lead' : 'Vunnen · betald', tone: 'settled' }
  }
  if (row.status === 'lost') return { label: 'Skickad · ej vald', tone: 'muted' }
  if (row.status === 'sent') return { label: 'Skickad', tone: 'sent' }
  return { label: 'Utkast', tone: 'muted' }
}
