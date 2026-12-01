// Pure helpers for the admin page that turns V2 on, one flag or city at a
// time (/admin/v2). Contract: docs/v2/CONTRACTS.md §2.1, §5, §7.

import { v2AutoApproveForCity } from '../../../supabase/functions/_shared/v2/eligibility'
import { v2StateDefaults } from './cities'
import type { V2CityState } from './contracts'

export interface FlagGroup {
  id: string
  title: string
  /** Matches a flag key; first group that matches wins. */
  match: (key: string) => boolean
}

export const FLAG_GROUPS: FlagGroup[] = [
  { id: 'liquidity', title: 'Kedjan kund–verkstad', match: (key) => key.startsWith('v2.liquidity.') },
  { id: 'reviews', title: 'Utfall och recensioner', match: (key) => key.startsWith('v2.reviews.') },
  { id: 'retention', title: 'Påminnelser och utskick', match: (key) => key.startsWith('v2.retention.') },
  { id: 'directory', title: 'Verkstadskatalog', match: (key) => key.startsWith('v2.directory.') },
  { id: 'prisindex', title: 'Cykelprisindex', match: (key) => key.startsWith('v2.prisindex.') },
  { id: 'content', title: 'Guider', match: (key) => key.startsWith('v2.seo.') },
  { id: 'money', title: 'Pris och abonnemang', match: (key) => key.startsWith('v2.pricing.') || key.startsWith('v2.subscriptions.') },
  { id: 'data', title: 'Data', match: (key) => key.startsWith('v2.datamoat.') },
  { id: 'other', title: 'Övrigt', match: () => true },
]

export const flagGroupOf = (key: string): FlagGroup =>
  FLAG_GROUPS.find((group) => group.match(key)) ?? FLAG_GROUPS[FLAG_GROUPS.length - 1]

/** Groups flags in FLAG_GROUPS order, keys sorted within a group. */
export function groupFlags<T extends { key: string }>(flags: T[]): { group: FlagGroup; flags: T[] }[] {
  return FLAG_GROUPS
    .map((group) => ({
      group,
      flags: flags.filter((flag) => flagGroupOf(flag.key).id === group.id).sort((a, b) => a.key.localeCompare(b.key)),
    }))
    .filter((entry) => entry.flags.length > 0)
}

/** When a flag may be turned on (CONTRACTS.md §7), in short. */
export const GATE_RULES: Record<string, string> = {
  'G-L1': 'Skuggläge i minst 7 dagar utan felmatchningar jämfört med exakt stad.',
  'G-L2': 'Cron-jobben verifierade i produktion och en provkörning (dry_run) granskad.',
  'G-L3': 'Minst en vinnare som slutat svara har setts i händelseloggen.',
  'G-R1': 'Vinster loggas som händelser (quote.settled) i minst 7 dagar.',
  'G-R2': 'Minst 5 avslutade jobb i Linköping och spärrarna mot missbruk testade.',
  'G-D1': 'Staden är ACTIVE eller LIMITED, minst 3 godkända verkstäder har sagt ja till publik profil och katalogen får indexeras.',
  'G-P1': 'Minst en kategori med 3 offerter de senaste 90 dagarna.',
  'G-P2': 'Visas per stad och kategori först vid 3 offerter; styrs i databasen.',
  'G-C1': 'Minst en guide granskad av redaktionen; högst 6 publiceringar per månad.',
  'G-T1': 'Avregistrering provad hela vägen och DMARC/DKIM i ordning för utskicken.',
  'G-S1': 'Linköping: minst 30 ärenden per månad i två månader, minst 60 % får offert, minst 5 aktiva verkstäder, minst hälften väljer.',
  // Flaggan nämner G-M1, men §7 beskriver ingen tröskel för den.
  'G-M1': 'Ingen tröskel beskriven i CONTRACTS.md §7.',
  'G-X1': 'Prisinställningen har gett samma värde som koden i minst 7 dagar.',
}

export const gateOf = (description: string | null | undefined): string | null =>
  description?.match(/\bG-[A-Z0-9]+\b/)?.[0] ?? null

/** Flags that do nothing unless another flag is on as well. */
export const PARENT_FLAG: Record<string, string> = {
  'v2.retention.dormant_reactivation': 'v2.retention.lifecycle',
  'v2.retention.weekly_digest': 'v2.retention.lifecycle',
  'v2.retention.seasonal_reactivation': 'v2.retention.lifecycle',
  'v2.retention.performance_summary': 'v2.retention.lifecycle',
  'v2.retention.profile_nudge': 'v2.retention.lifecycle',
  'v2.retention.workshop_notifications': 'v2.retention.lifecycle',
  'v2.reviews.verified_reviews': 'v2.reviews.outcome_lifecycle',
  'v2.prisindex.public_display': 'v2.prisindex.engine',
}

export const CITY_STATE_ORDER: V2CityState[] = ['ACTIVE', 'LIMITED', 'SUPPLY_BUILDING', 'PAUSED', 'RESEARCH']

export const CITY_STATE_LABEL: Record<V2CityState, string> = {
  ACTIVE: 'Aktiv',
  LIMITED: 'Begränsad',
  SUPPLY_BUILDING: 'Bygger upp verkstäder',
  PAUSED: 'Pausad',
  RESEARCH: 'Utreds',
}

/** What happens to a new request in a city, in the same terms as submit-bike-request. */
export function cityRequestRule(config: {
  state: V2CityState
  demand_open: boolean
  auto_approve_requests: boolean
}): string {
  if (!config.demand_open) {
    return config.state === 'PAUSED'
      ? 'Formuläret tar inte emot nya ärenden. Pågående ärenden går klart.'
      : 'Formuläret tar inte emot ärenden. Besökare kan be om besked när staden öppnar.'
  }
  switch (v2AutoApproveForCity({
    state: config.state,
    demandOpen: config.demand_open,
    autoApproveRequests: config.auto_approve_requests,
  })) {
    case 'approve':
      return 'Publiceras direkt, även om staden saknar verkstad.'
    case 'legacy_gate':
      return 'Publiceras direkt om en godkänd verkstad i staden lämnat offert de senaste 30 dagarna. Annars väntar ärendet på granskning.'
    default:
      return 'Väntar alltid på din granskning.'
  }
}

/** Columns to write when the admin picks a new state (state defaults, CONTRACTS.md §2.1). */
export function cityConfigForState(state: V2CityState) {
  const defaults = v2StateDefaults(state)
  return { state, demand_open: defaults.demandOpen, auto_approve_requests: defaults.autoApprove }
}

/** A warning when a city would publish requests that no workshop can see. */
export function cityWarning(config: { state: V2CityState; demand_open: boolean; auto_approve_requests: boolean }, approvedWorkshops: number): string | null {
  const rule = v2AutoApproveForCity({
    state: config.state,
    demandOpen: config.demand_open,
    autoApproveRequests: config.auto_approve_requests,
  })
  if (rule === 'approve' && approvedWorkshops === 0) {
    return 'Ingen godkänd verkstad i staden: kunder får beskedet att ärendet skickats, men ingen kan svara.'
  }
  return null
}
