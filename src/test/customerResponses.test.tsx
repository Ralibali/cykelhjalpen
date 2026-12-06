import { FunctionsHttpError } from '@supabase/supabase-js'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { HelmetProvider } from 'react-helmet-async'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import CustomerResponses from '@/pages/cykelhjalpen/CustomerResponses'

const mock = vi.hoisted(() => ({
  invoke: vi.fn(),
  toast: { error: vi.fn(), success: vi.fn(), info: vi.fn(), loading: vi.fn() },
}))

vi.mock('@/integrations/supabase/client', () => ({ supabase: { functions: { invoke: mock.invoke } } }))
vi.mock('sonner', () => ({ toast: mock.toast }))
vi.mock('@/hooks/usePageTracking', () => ({ trackClick: vi.fn() }))
vi.mock('@/lib/analytics', () => ({ trackEvent: vi.fn() }))
vi.mock('@/lib/v2/useV2Flag', () => ({ useV2Flag: () => false }))
vi.mock('@/components/cykelhjalpen/CykelNavbar', () => ({ default: () => null }))
vi.mock('@/components/cykelhjalpen/CykelFooter', () => ({ default: () => null }))
vi.mock('@/components/cykelhjalpen/OutcomeReviewCard', () => ({ default: () => null }))
vi.mock('@/components/cykelhjalpen/CustomerRetentionSection', () => ({ default: () => null }))

const GENERIC = 'Edge Function returned a non-2xx status code'
const httpError = (body: unknown, status = 400) => new FunctionsHttpError(new Response(JSON.stringify(body), { status }))

const workshop = { id: 'workshop-1', company_name: 'Testverkstaden', phone: '0701234567', email: 'verkstad@example.test', website: null }
const request = {
  id: 'request-1', customer_name: 'Anna', bike_type: 'Elcykel', repair_category: 'Bromsar', description: 'Bromsarna tar dåligt.',
  city: 'Linköping', urgency: null, can_drop_off: true, wants_pickup: false, status: 'has_offers', admin_status: 'approved',
  rejected_reason: null, created_at: '2026-10-01T10:00:00Z', closed_at: null,
}
const quote = {
  id: 'response-1', message: 'Vi byter bromsbelägg.', estimated_price_min: 300, estimated_price_max: 450,
  estimated_time: null, can_pickup: false, status: 'sent', workshop,
}
const openRequest = { data: { request, responses: [quote], images: [] }, error: null }

const loads = () => mock.invoke.mock.calls.filter(([name]) => name === 'get-bike-request-by-token')

const mount = (expectedPhotos?: number) => render(<HelmetProvider><MemoryRouter initialEntries={[{ pathname: '/mitt-arende/token-1', state: { expectedPhotos, photoRequestId: request.id } }]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
  <Routes><Route path="/mitt-arende/:token" element={<CustomerResponses />} /></Routes>
</MemoryRouter></HelmetProvider>)

// The page reloads when the tab becomes visible; let that reload settle.
const reloadOnVisible = () => act(async () => {
  document.dispatchEvent(new Event('visibilitychange'))
  await new Promise((resolve) => setTimeout(resolve, 50))
})

beforeEach(() => {
  vi.clearAllMocks()
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' })
})
afterEach(cleanup)

describe('customer responses', () => {
  it('compares a ceiling, an open-ended range and an unpriced quote without declaring a cheapest shop', async () => {
    mock.invoke.mockResolvedValue({ data: { request, images: [], responses: [
      { ...quote, estimated_price_min: null, estimated_price_max: 450, available_from_local: '2027-03-15T09:15:00', can_pickup: true },
      { ...quote, id: 'q2', workshop: { ...workshop, company_name: 'Andra verkstaden' }, estimated_price_min: 0, estimated_price_max: null },
      { ...quote, id: 'q3', workshop: { ...workshop, company_name: 'Tredje verkstaden' }, estimated_price_min: null, estimated_price_max: null },
    ] }, error: null })
    mount()
    const table = within(await screen.findByRole('region', { name: 'Jämför pris, tid och hämtning' }))
    expect(table.getByText(/09:15/)).toHaveAttribute('datetime', '2027-03-15T09:15:00')
    expect(table.getAllByText('Ej angiven')).toHaveLength(2)
    expect(table.getByText('Högst 450 kr')).toBeInTheDocument()
    expect(table.getByText('Från 0 kr')).toBeInTheDocument()
    expect(table.getByText('Pris ej angivet')).toBeInTheDocument()
    expect(table.getByText('Erbjuds')).toBeInTheDocument()
    expect(screen.queryByText('Bästa pris')).not.toBeInTheDocument()
  })

  it('reattaches a missing photo after reload without resubmitting or exceeding the expected count', async () => {
    let finishUpload!: () => void
    const pendingUpload = new Promise<void>(resolve => { finishUpload = resolve })
    mock.invoke.mockImplementation(async (name: string) => {
      if (name === 'upload-bike-image') {
        await pendingUpload
        return { data: { success: true }, error: null }
      }
      return loads().length === 1 ? openRequest : {
        data: { ...openRequest.data, images: [{ id: 'image-1', url: 'https://example.test/bike.jpg' }] }, error: null,
      }
    })
    mount(1)
    expect(await screen.findByText('Uppladdade bilder (0 av 1)')).toBeInTheDocument()
    const picker = screen.getByLabelText('Lägg till saknade bilder')
    const photo = new File(['test'], 'cykel.jpg', { type: 'image/jpeg' })
    fireEvent.change(picker, { target: { files: [photo, photo] } })
    expect(mock.toast.error).toHaveBeenCalledWith('Det finns plats för en bild till.')
    fireEvent.change(picker, { target: { files: [photo] } })
    expect(screen.queryByLabelText('Lägg till saknade bilder')).toBeNull()
    const uploads = mock.invoke.mock.calls.filter(([name]) => name === 'upload-bike-image')
    expect(uploads).toHaveLength(1)
    expect(uploads[0][1].body.get('request_id')).toBe(request.id)
    expect(uploads[0][1].body.get('view_token')).toBe('token-1')
    finishUpload()
    expect(await screen.findByRole('img', { name: 'Uppladdad bild på cykelproblemet' })).toBeInTheDocument()
    expect(screen.queryByText('Uppladdade bilder (0 av 1)')).toBeNull()
    expect(mock.invoke.mock.calls.some(([name]) => name === 'submit-bike-request')).toBe(false)
  })

  it('rechecks the server before retrying a photo whose upload response was lost', async () => {
    mock.invoke.mockImplementation(async (name: string) => {
      if (name === 'upload-bike-image') throw new Error('Upload response lost')
      if (loads().length === 1) return openRequest
      if (loads().length === 2) throw new Error('Offline')
      return { data: { ...openRequest.data, images: [{ id: 'image-1', url: 'https://example.test/bike.jpg' }] }, error: null }
    })
    mount(1)
    const picker = await screen.findByLabelText('Lägg till saknade bilder')
    fireEvent.change(picker, { target: { files: [new File(['test'], 'cykel.jpg', { type: 'image/jpeg' })] } })
    const check = await screen.findByRole('button', { name: 'Kontrollera bilder igen' })
    expect(screen.queryByLabelText('Lägg till saknade bilder')).toBeNull()
    fireEvent.click(check)
    expect(await screen.findByRole('img', { name: 'Uppladdad bild på cykelproblemet' })).toBeInTheDocument()
    expect(mock.invoke.mock.calls.filter(([name]) => name === 'upload-bike-image')).toHaveLength(1)
    expect(screen.queryByLabelText('Lägg till saknade bilder')).toBeNull()
  })

  it('opens a new request from an expired case with its city and problem', async () => {
    mock.invoke.mockResolvedValue({ data: { request: { ...request, status: 'expired' }, responses: [], images: [] }, error: null })
    mount()
    expect(await screen.findByRole('heading', { name: 'Ärendet är avslutat' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Skapa ett nytt ärende' })).toHaveAttribute('href', '/skicka-arende?stad=linkoping&problem=Bromsar')
    expect(screen.queryByText(/Inga prisförslag ännu/)).not.toBeInTheDocument()
  })

  it('unlocks the chosen workshop contact when the pending payment settles', async () => {
    const completed = (unlocked: boolean) => ({ data: { request: { ...request, status: 'completed' }, images: [], responses: [
      { ...quote, status: 'won', contact_unlocked: unlocked },
    ] }, error: null })
    mock.invoke.mockResolvedValueOnce(completed(false)).mockResolvedValue(completed(true))
    mount()
    await screen.findByRole('heading', { name: 'Du har valt verkstad' })
    expect(screen.queryByRole('link', { name: 'Ring Testverkstaden' })).not.toBeInTheDocument()
    await reloadOnVisible()
    expect(await screen.findByRole('link', { name: 'Ring Testverkstaden' })).toHaveAttribute('href', 'tel:0701234567')
  })

  it('shows the server message when the first load fails', async () => {
    mock.invoke.mockResolvedValue({ data: null, error: httpError({ error: 'Kunde inte läsa ärendet just nu.' }, 500) })
    mount()
    expect(await screen.findByRole('heading', { name: 'Kunde inte läsa ärendet' })).toBeInTheDocument()
    expect(screen.getByText('Kunde inte läsa ärendet just nu.')).toBeInTheDocument()
    expect(screen.queryByText(GENERIC)).not.toBeInTheDocument()
  })

  it('keeps the loaded request when a background refresh fails', async () => {
    mock.invoke.mockResolvedValueOnce(openRequest)
    mount()
    expect(await screen.findByText('Bromsarna tar dåligt.')).toBeInTheDocument()

    mock.invoke.mockResolvedValueOnce({ data: null, error: httpError({ error: 'Kunde inte läsa ärendet just nu.' }, 500) })
    await reloadOnVisible()
    expect(loads()).toHaveLength(2)
    expect(screen.queryByRole('heading', { name: 'Kunde inte läsa ärendet' })).not.toBeInTheDocument()
    expect(screen.getByText('Bromsarna tar dåligt.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Välj denna verkstad' })).toBeInTheDocument()
  })

  it('shows the server message and refreshes when the winner can no longer be chosen', async () => {
    const chosenElsewhere = {
      data: {
        request: { ...request, status: 'completed' },
        responses: [{ ...quote, status: 'lost' }, { ...quote, id: 'response-2', status: 'won', workshop: { ...workshop, id: 'workshop-2', company_name: 'Andra verkstaden' } }],
        images: [],
      },
      error: null,
    }
    mock.invoke.mockImplementation(async (name: string) => {
      if (name === 'select-bike-winner') return { data: null, error: httpError({ error: 'En verkstad är redan vald för det här ärendet.' }) }
      return loads().length > 1 ? chosenElsewhere : openRequest
    })
    mount()
    fireEvent.click(await screen.findByRole('button', { name: 'Välj denna verkstad' }))
    fireEvent.click(screen.getByRole('button', { name: 'Ja, välj verkstaden' }))

    await waitFor(() => expect(mock.toast.error).toHaveBeenCalledWith('Kunde inte registrera valet.', {
      description: 'En verkstad är redan vald för det här ärendet.',
    }))
    await waitFor(() => expect(loads()).toHaveLength(2))
    expect(await screen.findByRole('heading', { name: 'Du har valt verkstad' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Välj denna verkstad' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Ja, välj verkstaden' })).not.toBeInTheDocument()
  })
})
