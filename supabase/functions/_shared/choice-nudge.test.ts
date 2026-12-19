import { assertEquals } from 'jsr:@std/assert'
import { dueChoiceSteps, isHasOffersNudgeDue, isHasOffersNudgeStale } from './choice-nudge.ts'

const NOW = new Date('2026-08-20T12:00:00.000Z')
const hoursAgo = (hours: number) => new Date(NOW.getTime() - hours * 3_600_000).toISOString()

Deno.test('has_offers-knuff är inte redo efter 23 timmar', () => {
  assertEquals(isHasOffersNudgeDue(hoursAgo(23), NOW), false)
})

Deno.test('has_offers-knuff är redo efter 25 timmar', () => {
  assertEquals(isHasOffersNudgeDue(hoursAgo(25), NOW), true)
})


const steps = (ageDays: number) => [...dueChoiceSteps(ageDays)].sort()

Deno.test('valfönstret: dag 0 skickar bara klart-SMS', () => {
  assertEquals(steps(0.1), ['ready_sms'])
})

Deno.test('valfönstret: dag 2–4 skickar bara påminnelsemejlet', () => {
  assertEquals(steps(2.5), ['reminder_email'])
})

Deno.test('valfönstret: sista dygnet ger påminnelse och sista-chansen-SMS', () => {
  assertEquals(steps(4.5), ['last_call_sms', 'reminder_email'])
})

Deno.test('valfönstret: dag 5 går ut och skickar slutmejl, inte påminnelse', () => {
  assertEquals(steps(5.2), ['expire', 'expired_email'])
})

Deno.test('valfönstret: gamla ärenden går ut utan utskick', () => {
  // Första körningen mot ärenden som stängdes för länge sedan får inte
  // skicka klart-SMS, påminnelse och slutmejl på samma gång.
  assertEquals(steps(40), ['expire'])
})

Deno.test('valfönstret: ogiltig ålder ger inga steg', () => {
  assertEquals(steps(Number.NaN), [])
  assertEquals(steps(-1), [])
})

Deno.test('has_offers-knuff: offert äldre än fem dygn räknas som gammal', () => {
  assertEquals(isHasOffersNudgeStale(hoursAgo(121), NOW), true)
  assertEquals(isHasOffersNudgeStale(hoursAgo(30), NOW), false)
  assertEquals(isHasOffersNudgeStale(null, NOW), true)
})
