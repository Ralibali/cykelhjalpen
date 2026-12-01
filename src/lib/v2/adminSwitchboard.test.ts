import { describe, expect, it } from 'vitest'
import { V2_FLAG_KEYS } from './contracts'
import {
  CITY_STATE_ORDER,
  GATE_RULES,
  cityConfigForState,
  cityRequestRule,
  cityWarning,
  flagGroupOf,
  gateOf,
  groupFlags,
} from './adminSwitchboard'

describe('flaggrupper', () => {
  it('varje känd flagga hamnar i en grupp, och bara workshop_magic_quote i Övrigt', () => {
    const other = V2_FLAG_KEYS.filter((key) => flagGroupOf(key).id === 'other')
    expect(other).toEqual(['workshop_magic_quote'])
  })

  it('grupperar i fast ordning och sorterar inom gruppen', () => {
    const grouped = groupFlags([{ key: 'v2.reviews.verified_reviews' }, { key: 'v2.liquidity.winner_reminders' }, { key: 'v2.liquidity.reselection' }])
    expect(grouped.map((entry) => entry.group.id)).toEqual(['liquidity', 'reviews'])
    expect(grouped[0].flags.map((flag) => flag.key)).toEqual(['v2.liquidity.reselection', 'v2.liquidity.winner_reminders'])
  })
})

describe('grindar', () => {
  it('läser grinden ur flaggans beskrivning', () => {
    expect(gateOf('påminnelser om vinstavgift + stalled-recovery (gate G-L2)')).toBe('G-L2')
    expect(gateOf('ingen grind här')).toBeNull()
    expect(gateOf(null)).toBeNull()
  })

  it('har en regel för varje grind som beskrivningarna nämner', () => {
    for (const gate of ['G-L1', 'G-L2', 'G-L3', 'G-R1', 'G-R2', 'G-D1', 'G-P1', 'G-P2', 'G-C1', 'G-T1', 'G-S1', 'G-M1', 'G-X1']) {
      expect(GATE_RULES[gate], gate).toBeTruthy()
    }
  })
})

describe('stadsstatus', () => {
  it('samma regel som submit-bike-request för varje status', () => {
    const rules = Object.fromEntries(CITY_STATE_ORDER.map((state) => [state, cityRequestRule(cityConfigForState(state))]))
    expect(rules.ACTIVE).toMatch(/30 dagarna/)
    expect(rules.LIMITED).toMatch(/Publiceras direkt, även/)
    expect(rules.SUPPLY_BUILDING).toMatch(/granskning/)
    expect(rules.PAUSED).toMatch(/Pågående/)
    expect(rules.RESEARCH).toMatch(/tar inte emot/)
  })

  it('statusbyte skriver statusens standardvärden', () => {
    expect(cityConfigForState('LIMITED')).toEqual({ state: 'LIMITED', demand_open: true, auto_approve_requests: true })
    expect(cityConfigForState('SUPPLY_BUILDING')).toEqual({ state: 'SUPPLY_BUILDING', demand_open: true, auto_approve_requests: false })
    expect(cityConfigForState('PAUSED')).toEqual({ state: 'PAUSED', demand_open: false, auto_approve_requests: false })
  })

  it('varnar när en stad publicerar ärenden utan verkstad', () => {
    expect(cityWarning(cityConfigForState('LIMITED'), 0)).toMatch(/Ingen godkänd verkstad/)
    expect(cityWarning(cityConfigForState('LIMITED'), 2)).toBeNull()
    expect(cityWarning(cityConfigForState('ACTIVE'), 0)).toBeNull()
  })
})
