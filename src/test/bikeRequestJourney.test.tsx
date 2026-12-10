import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { HelmetProvider } from 'react-helmet-async'
import { Link, MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import BikeRequestWizard from '@/pages/cykelhjalpen/BikeRequestWizard'
import CykelSeoPage from '@/pages/cykelhjalpen/CykelSeoPageV5'
import { saveRequestDraft, readRequestDraft } from '@/lib/bikeRequestDraft'
import { makeDefaultBikeRequest } from '@/lib/bikeRequestForm'

const mock = vi.hoisted(() => ({
  invoke: vi.fn(), toast: { error: vi.fn(), success: vi.fn(), info: vi.fn(), loading: vi.fn(() => 'photos') },
}))
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { rpc: async () => ({ data: {}, error: null }), functions: { invoke: mock.invoke } },
}))
vi.mock('sonner', () => ({ toast: mock.toast }))
vi.mock('@/hooks/usePageTracking', () => ({ trackClick: vi.fn() }))
vi.mock('@/lib/v2/flags', () => ({ isV2FlagOn: async () => false }))
vi.mock('@/lib/v2/directory', () => ({ useDirectoryGate: () => ({ indexable: false }), cityDirectoryPath: () => '/verkstader' }))
vi.mock('@/components/cykelhjalpen/CykelNavbar', () => ({ default: () => null }))
vi.mock('@/components/cykelhjalpen/CykelFooter', () => ({ default: () => null }))
vi.mock('@/components/cykelhjalpen/Turnstile', () => ({
  default: ({ onVerify }: { onVerify: (token: string) => void }) => <button onClick={() => onVerify('test-verification')}>Verifiera</button>,
}))

const mount = (url: string, nextUrl?: string) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <HelmetProvider><MemoryRouter initialEntries={[url]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      {nextUrl && <Link to={nextUrl}>Byt stadslänk</Link>}
      <Routes>
        <Route path="/elcykel-reparation-linkoping" element={<CykelSeoPage />} />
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
  it('carries the local service page context into an editable request', async () => {
    mount('/elcykel-reparation-linkoping')
    fireEvent.click(screen.getByRole('link', { name: 'Få prisförslag gratis' }))
    expect(await screen.findByLabelText('Beskriv problemet')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Elcykel-problem' })).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(screen.getByRole('button', { name: 'Bromsar' }))
    expect(screen.getByRole('button', { name: 'Bromsar' })).toHaveAttribute('aria-pressed', 'true')
    fireEvent.change(screen.getByLabelText('Beskriv problemet'), { target: { value: 'Frambromsen tar för dåligt.' } })
    fireEvent.click(screen.getByRole('button', { name: 'Fortsätt' }))
    expect(screen.getByLabelText('Vilken stad finns cykeln i?')).toHaveValue('Linköping')
    expect(mock.invoke.mock.calls.some(([name]) => name === 'submit-bike-request')).toBe(false)
  })

  it('opens the receipt and clears the draft before an image upload settles', async () => {
    let rejectUpload!: (reason: Error) => void
    const pendingUpload = new Promise((_, reject) => { rejectUpload = reject })
    mock.invoke.mockImplementation(async (name: string) => {
      if (name === 'get-turnstile-key') return { data: { siteKey: 'test-site-key' }, error: null }
      if (name === 'submit-bike-request') return { data: { id: 'test-id', view_token: 'test-view', admin_status: 'approved' }, error: null }
      if (name === 'upload-bike-image') return pendingUpload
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
    expect(mock.toast.loading).toHaveBeenCalledWith('Dina bilder laddas upp. Låt fliken vara öppen.')
    expect(readRequestDraft().form.customer_email).toBe('')
    rejectUpload(new Error('Image upload interrupted'))
    await waitFor(() => expect(mock.toast.error).toHaveBeenCalledWith(expect.stringContaining('Ditt ärende är mottaget'), { id: 'photos' }))
  }, 15_000)

  it('moves an older draft into this tab and resets consent and stale location details', () => {
    localStorage.setItem('cykelhjalpen_request_draft_v3', JSON.stringify({
      ...makeDefaultBikeRequest('Lund'), postcode: '222 22', customer_name: 'Alex', consent: true, reminder_opt_in: true,
    }))
    const restored = readRequestDraft({ city: 'Linköping' })
    expect(restored.form).toMatchObject({ city: 'Linköping', postcode: '', customer_name: 'Alex', consent: false, reminder_opt_in: false })
    saveRequestDraft(restored.form, restored.step, restored.hadPhotos)
    expect(localStorage.getItem('cykelhjalpen_request_draft_v3')).toBeNull()
    expect(readRequestDraft()).toEqual(restored)
  })

  it('restores the saved step and contact details after reload, and requires fresh consent', async () => {
    const draft = { ...makeDefaultBikeRequest('Lund'), bike_type: 'Elcykel', repair_category: 'Bromsar',
      description: 'Bromsarna på framhjulet tar för dåligt.', customer_name: 'Alex', consent: true }
    saveRequestDraft(draft, 3, false)
    const first = mount('/skicka-arende')
    expect(screen.getByLabelText('Namn')).toHaveValue('Alex')
    expect(screen.getByRole('checkbox', { name: /Jag har läst/ })).not.toBeChecked()
    fireEvent.change(screen.getByLabelText('Namn'), { target: { value: 'Alex Berg' } })
    first.unmount()
    mount('/skicka-arende')
    expect(screen.getByLabelText('Namn')).toHaveValue('Alex Berg')
  })

  it('returns to the photo step after reload and lets the customer continue without attachments', async () => {
    saveRequestDraft({ ...makeDefaultBikeRequest('Lund'), bike_type: 'Elcykel', repair_category: 'Bromsar',
      description: 'Bromsarna på framhjulet tar för dåligt.' }, 3, true)
    const first = mount('/skicka-arende')
    expect(screen.getByText(/Dina tidigare valda bilder behöver läggas till igen/)).toBeInTheDocument()
    expect(screen.getByLabelText('Välj upp till fyra bilder')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Fortsätt' }))
    first.unmount()
    mount('/skicka-arende')
    expect(screen.getByLabelText('Vilken stad finns cykeln i?')).toHaveValue('Lund')
    expect(screen.queryByText(/Dina tidigare valda bilder/)).toBeNull()
  })

  it('stops at the first incomplete step even if an old draft records a later step', () => {
    saveRequestDraft({ ...makeDefaultBikeRequest('Lund'), bike_type: 'Elcykel' }, 3, false)
    expect(readRequestDraft().step).toBe(1)
  })

  it('keeps the cyclist’s edits on the same city link and applies a new link when it changes', () => {
    const prefill = { city: 'Lund', bikeType: 'Elcykel', category: 'Bromsar' } as const
    const edited = { ...makeDefaultBikeRequest('Uppsala'), area: 'Centrum', postcode: '753 10',
      bike_type: 'Mountainbike', repair_category: 'Hjul / ekrar', description: 'En eker har gått av på framhjulet.' }
    saveRequestDraft(edited, 3, false, prefill)
    expect(readRequestDraft(prefill)).toMatchObject({ form: edited, step: 3 })
    expect(readRequestDraft({ ...prefill, city: 'Linköping' })).toMatchObject({
      form: { city: 'Linköping', area: '', postcode: '', bike_type: 'Mountainbike' }, step: 2,
    })
  })

  it('applies a changed city link when navigating between requests in the same tab', () => {
    mount('/skicka-arende?stad=lund&cykel=Elcykel&problem=Bromsar', '/skicka-arende?stad=linkoping&cykel=Elcykel&problem=Bromsar')
    fireEvent.change(screen.getByLabelText('Beskriv problemet'), { target: { value: 'Frambromsen tar väldigt dåligt.' } })
    fireEvent.click(screen.getByRole('button', { name: 'Fortsätt' }))
    expect(screen.getByLabelText('Vilken stad finns cykeln i?')).toHaveValue('Lund')
    fireEvent.click(screen.getByRole('link', { name: 'Byt stadslänk' }))
    expect(screen.getByLabelText('Vilken stad finns cykeln i?')).toHaveValue('Linköping')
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
