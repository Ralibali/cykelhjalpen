import { afterEach, describe, expect, it } from 'vitest'
import { clearRequestDraft, readRequestDraft, saveRequestDraft } from './bikeRequestDraft'
import { makeDefaultBikeRequest } from './bikeRequestForm'

const ryd = { city: 'Linköping' } as const
const lund = {
  ...makeDefaultBikeRequest('Lund'),
  bike_type: 'Elcykel',
  repair_category: 'Bromsar',
  description: 'Frambromsen tar ojämnt och behöver justeras.',
  area: 'Norra Fäladen',
  postcode: '226 47',
}

afterEach(clearRequestDraft)

describe('ort i påbörjat cykelärende', () => {
  it('behåller egen ort med område och postnummer från ett generiskt utkast via Ryd och tillbaka', () => {
    saveRequestDraft(lund, 2, false, { city: null })
    const fromRyd = readRequestDraft(ryd)
    expect(fromRyd).toMatchObject({ form: lund, step: 2 })
    saveRequestDraft(fromRyd.form, fromRyd.step, false, ryd)
    expect(readRequestDraft().form).toEqual(lund)
    expect(readRequestDraft({ city: 'Uppsala' }).form).toEqual(lund)
  })

  it('behåller ett ändrat ortsval även utan adress', () => {
    saveRequestDraft(makeDefaultBikeRequest('Lund'), 0, false, { city: 'Umeå' })
    expect(readRequestDraft(ryd).form.city).toBe('Lund')
  })

  it.each([{ area: 'Norra Fäladen' }, { postcode: '226 47' }])('bevarar tillagd platsinfo %j vid ny länk', details => {
    const form = { ...makeDefaultBikeRequest('Lund'), ...details }
    saveRequestDraft(form, 0, false, { city: 'Lund' })
    expect(readRequestDraft(ryd).form).toEqual(form)
  })

  it('förväljer rätt ort för nya ärenden och kan ersätta ett orört förval', () => {
    expect(readRequestDraft().form.city).toBe('')
    const draft = readRequestDraft(ryd)
    expect(draft.form.city).toBe('Linköping')
    saveRequestDraft(draft.form, 0, false, ryd)
    expect(readRequestDraft({ city: 'Uppsala' }).form.city).toBe('Uppsala')
  })

  it('kopplar inte en okänd sparad ort till en ny adress', () => {
    sessionStorage.setItem('cykelhjalpen_request_draft_v4', JSON.stringify({ ...lund, city: 'Okänd' }))
    expect(readRequestDraft(ryd).form).toMatchObject({ city: 'Linköping', area: '', postcode: '' })
  })

  it('resets the legacy postcode on a new city link and requires fresh consent', () => {
    localStorage.setItem('cykelhjalpen_request_draft_v3', JSON.stringify({
      ...lund, customer_name: 'Alex', consent: true, reminder_opt_in: true,
    }))
    expect(readRequestDraft(ryd).form).toMatchObject({
      city: 'Linköping', area: '', postcode: '', customer_name: 'Alex', consent: false, reminder_opt_in: false,
    })
  })

  it('applies a different fully specified repair link and asks for the new address', () => {
    const prefill = { city: 'Lund', bikeType: 'Elcykel', category: 'Bromsar' } as const
    const edited = { ...lund, city: 'Uppsala' as const, area: 'Centrum', postcode: '753 10' }
    saveRequestDraft(edited, 3, false, prefill)
    expect(readRequestDraft(prefill)).toMatchObject({ form: edited })
    expect(readRequestDraft({ ...prefill, ...ryd })).toMatchObject({
      form: { city: 'Linköping', area: '', postcode: '', bike_type: 'Elcykel' }, step: 2,
    })
  })
})
