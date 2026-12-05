import { describe, expect, it } from 'vitest'
import { bikeResponseLabel, bikeResponseSummary } from './bikeResponseSummary'

describe('bikeResponseSummary', () => {
  it('räknar skickade offerter på status, inte på betalning', () => {
    const summary = bikeResponseSummary([
      { status: 'sent', paid: false },
      { status: 'sent', paid: false },
      { status: 'won', paid: false },
      { status: 'lost', paid: false },
      { status: 'draft', paid: false },
    ])
    expect(summary).toEqual({ sent: 4, drafts: 1, won: 1, settled: 0, hasReply: true })
  })

  it('ett ärende med bara utkast har inget svar', () => {
    expect(bikeResponseSummary([{ status: 'draft' }, { status: 'pending_payment' }]).hasReply).toBe(false)
  })

  it('reglerad vinst kräver både vunnen och betald', () => {
    expect(bikeResponseSummary([{ status: 'won', paid: true }, { status: 'won', paid: false }]).settled).toBe(1)
  })
})

describe('bikeResponseLabel', () => {
  it('skiljer på vunnen, väntande betalning och skickad', () => {
    expect(bikeResponseLabel({ status: 'won', paid: true, used_free_lead: true }).label).toBe('Vunnen · gratis-lead')
    expect(bikeResponseLabel({ status: 'won', paid: true }).label).toBe('Vunnen · betald')
    expect(bikeResponseLabel({ status: 'won', paid: false }).tone).toBe('waiting')
    expect(bikeResponseLabel({ status: 'sent', paid: false }).label).toBe('Skickad')
    expect(bikeResponseLabel({ status: 'lost' }).label).toBe('Skickad · ej vald')
    expect(bikeResponseLabel({ status: 'draft' }).label).toBe('Utkast')
  })
})
