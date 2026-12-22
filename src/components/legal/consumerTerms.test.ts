import { expect, it } from 'vitest'
import { EN_WIZARD } from '../../locales/en/wizard'
import customer from './CustomerTerms.tsx?raw'
import workshop from './WorkshopTerms.tsx?raw'
import quote from './QuoteDisclaimer.tsx?raw'
import terms from '../../pages/TermsPage.tsx?raw'

it('keeps the complaint period for goods separate from the two-year burden of proof', () => {
  for (const text of [customer, workshop]) {
    expect(text).toContain('ursprungliga fel som visar sig inom tre år')
    expect(text).toContain('inom skälig tid')
    expect(text).not.toMatch(/2 år för (varor|privatpersoner)/)
  }
  expect(customer).not.toContain('om verkstaden hämtar cykeln')
  expect(customer).toContain('14 dagars ångerrätt')
})

it('distinguishes platform pricing rules and the fee for winning a job', () => {
  expect([terms, customer, workshop, quote].join(' ')).not.toContain('32 §')
  expect(terms).not.toMatch(/betalt svar|köp anses levererat när verkstadens prisförslag/)
  expect(terms).toContain('8 och 38 §§')
  expect(terms).toContain('Vinstavgiften')
  expect(terms).toContain('En sådan betalning ska normalt återföras automatiskt.')
})

it('supplies English copy for the pricing and complaint rules, including both VAT amounts', () => {
  for (const source of [customer, workshop, quote, terms]) {
    const keys = [...source.matchAll(/\bt\('([^']+)'/g)].map(match => match[1])
    expect(keys.length).toBeGreaterThanOrEqual(1)
    for (const key of keys) {
      expect(EN_WIZARD[key]).toBeTruthy()
      if (key.includes('{feeGross}')) {
        expect(EN_WIZARD[key]).toContain('{feeGross}')
        expect(EN_WIZARD[key]).toContain('{fee}')
      }
    }
  }
})

it('preserves the legal duty to carry out urgent work in rules and sanctions', () => {
  for (const source of [workshop, terms, quote]) {
    const keys = [...source.matchAll(/\bt\('([^']+)'/g)].map(match => match[1])
    const rules = keys.filter(key => /godkänna det nya priset|godkännande innan|utan Kundens godkännande/.test(key))
    expect(rules.length).toBeGreaterThanOrEqual(2)
    for (const rule of rules) {
      expect(rule).toContain('brådskande tilläggsarbete')
      expect(EN_WIZARD[rule]).toContain('urgent additional work')
    }
  }
  expect(workshop).not.toContain('konsumentskyddslagen')
  expect(workshop).toContain('konsumentskyddslagstiftningen')
})

it('places the charge on the chosen quote and preserves the two free leads in English', () => {
  const section = terms.split('4. Lead-avgift')[1].split('5. Återbetalning')[0]
  const line = section.split('\n').find(row => row.includes('{feeGross}')) ?? ''
  const sentence = line.replace(/\{t\('([^']+)'[^\n]*?\)\}/g, (_, key) => EN_WIZARD[key]).replace(/<\/?strong>/g, '')
  expect(sentence).toContain('the shop is charged a fee of {fee} SEK excluding VAT ({feeGross} SEK including VAT).')
  expect(sentence).toContain('two free leads which are automatically used')
  expect(sentence).not.toContain('free leads charged')
})
