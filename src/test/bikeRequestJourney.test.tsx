import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { HelmetProvider } from 'react-helmet-async'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import BikeRequestWizard from '@/pages/cykelhjalpen/BikeRequestWizard'
import { saveRequestDraft, readRequestDraft } from '@/lib/bikeRequestDraft'
import { makeDefaultBikeRequest } from '@/lib/bikeRequestForm'

const mock = vi.hoisted(() => ({
  invoke: vi.fn(), toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() },
}))
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { rpc: async () => ({ data: {}, error: null }), functions: { invoke: mock.invoke } },
}))
vi.mock('sonner', () => ({ toast: mock.toast }))
vi.mock('@/hooks/usePageTracking', () => ({ trackClick: vi.fn() }))
vi.mock('@/lib/v2/flags', () => ({ isV2FlagOn: async () => false }))
vi.mock('@/components/cykelhjalpen/CykelNavbar', () => ({ default: () => null }))
vi.mock('@/components/cykelhjalpen/CykelFooter', () => ({ default: () => null }))
vi.mock('@/components/cykelhjalpen/Turnstile', () => ({
  default: ({ onVerify }: { onVerify: (token: string) => void }) => <button onClick={() => onVerify('test-verification')}>Verifiera</button>,
}))

const mount = (url: string) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <HelmetProvider><MemoryRouter initialEntries={[url]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <Routes>
        <Route path="/skicka-arende" element={<BikeRequestWizard />} />
        <Route path="/mitt-arende/test-view" element={<h1>Mitt mottagna ärende</h1>} />
      </Routes>
    </MemoryRouter></HelmetProvider>
  </QueryClientProvider>,
)

beforeEach(() => {
  vi.clearAllMocks()
  mock.invoke.mockReset().mockResolvedValue({ data: { siteKey: 'test-site-key' }, error: null })
  Object.defineProperty(window, 'scrollTo', { configurable: true, value: vi.fn() })
  Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: vi.fn(() => 'blob:test') })
  Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: vi.fn() })
})
afterEach(() => { cleanup(); vi.restoreAllMocks(); sessionStorage.clear(); localStorage.clear() })

describe('cyclist request journey', () => {
  it('takes pickup and urgency from a city link and opens the accepted request even if an image upload rejects', async () => {
    mock.invoke.mockImplementation(async (name: string) => {
      if (name === 'get-turnstile-key') return { data: { siteKey: 'test-site-key' }, error: null }
      if (name === 'submit-bike-request') return { data: { id: 'test-id', view_token: 'test-view', admin_status: 'approved' }, error: null }
      if (name === 'upload-bike-image') throw new Error('Image upload interrupted')
      throw new Error(name)
    })
    mount('/skicka-arende?stad=lund&cykel=Elcykel&problem=Bromsar')
    fireEvent.change(screen.getByLabelText('Beskriv problemet'), { target: { value: 'Frambromsen tar väldigt dåligt.' } })
    fireEvent.change(screen.getByLabelText('Välj upp till fyra bilder'), {
      target: { files: [new File(['test'], 'cykel.jpg', { type: 'image/jpeg' })] },
    })
    const next = () => fireEvent.click(screen.getByRole('button', { name: 'Fortsätt' }))
    next()
    expect(screen.getByLabelText('Vilken stad finns cykeln i?')).toHaveValue('Lund')
    fireEvent.click(screen.getByRole('button', { name: 'Den här veckan' }))
    fireEvent.click(screen.getByLabelText('Jag kan lämna in cykeln på verkstaden'))
    fireEvent.click(screen.getByLabelText('Jag vill helst att verkstaden hämtar cykeln'))
    const postcode = screen.getByLabelText(/Postnummer/)
    fireEvent.change(postcode, { target: { value: '22' } })
    next()
    expect(screen.getByRole('alert')).toHaveTextContent('Ange postnummer med fem siffror')
    expect(postcode).toHaveAttribute('aria-invalid', 'true')
    fireEvent.change(postcode, { target: { value: '222 22' } })
    next()
    fireEvent.change(screen.getByLabelText('Namn'), { target: { value: 'Testcyklist' } })
    fireEvent.change(screen.getByLabelText('E-post'), { target: { value: 'cyklist@example.test' } })
    fireEvent.click(screen.getByRole('checkbox', { name: /Jag har läst/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Verifiera' }))
    const submit = screen.getByRole('button', { name: 'Skicka gratis' })
    fireEvent.click(submit)
    expect(screen.getByRole('alert')).toHaveTextContent('Ange ditt mobilnummer')
    expect(mock.invoke.mock.calls.some(([name]) => name === 'submit-bike-request')).toBe(false)
    fireEvent.change(screen.getByLabelText('Mobilnummer'), { target: { value: '070-123 45 67' } })
    fireEvent.click(submit)
    expect(await screen.findByRole('heading', { name: 'Mitt mottagna ärende' })).toBeInTheDocument()
    expect(mock.invoke.mock.calls.filter(([name]) => name === 'submit-bike-request')).toHaveLength(1)
    expect(mock.invoke).toHaveBeenCalledWith('submit-bike-request', { body: expect.objectContaining({
      city: 'Lund', bike_type: 'Elcykel', repair_category: 'Bromsar', can_drop_off: false, wants_pickup: true, urgency: 'this_week',
    }) })
    expect(mock.toast.success).toHaveBeenCalledWith('Ditt ärende i Lund är publicerat.')
    expect(mock.toast.error).toHaveBeenCalledWith(expect.stringContaining('ärendet är ändå mottaget'))
    expect(readRequestDraft(null).customer_email).toBe('')
  })

  it('moves an older draft into this tab and resets consent and stale location details', () => {
    localStorage.setItem('cykelhjalpen_request_draft_v3', JSON.stringify({
      ...makeDefaultBikeRequest('Lund'), postcode: '222 22', customer_name: 'Alex', consent: true, reminder_opt_in: true,
    }))
    const restored = readRequestDraft('Linköping')
    expect(restored).toMatchObject({ city: 'Linköping', postcode: '', customer_name: 'Alex', consent: false, reminder_opt_in: false })
    saveRequestDraft(restored)
    expect(localStorage.getItem('cykelhjalpen_request_draft_v3')).toBeNull()
    expect(readRequestDraft(null)).toEqual(restored)
  })

  it('can start and edit a request when browser storage is unavailable', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('Storage blocked') })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('Storage full') })
    mount('/skicka-arende')
    fireEvent.click(screen.getByRole('button', { name: 'Elcykel' }))
    await waitFor(() => expect(screen.getByLabelText('Beskriv problemet')).toBeInTheDocument())
  })

  it('shows service failures before contact details and keeps edits when the service recovers', async () => {
    mock.invoke.mockRejectedValueOnce(new Error('Connection failed'))
    mount('/skicka-arende?stad=linkoping&cykel=Elcykel')
    expect(await screen.findByRole('alert')).toHaveTextContent('Formuläret kan inte skickas just nu')
    const description = screen.getByLabelText('Beskriv problemet')
    fireEvent.change(description, { target: { value: 'Framhjulet behöver riktas.' } })
    fireEvent.click(screen.getByRole('button', { name: 'Försök igen' }))
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull())
    expect(description).toHaveValue('Framhjulet behöver riktas.')
  })
})
