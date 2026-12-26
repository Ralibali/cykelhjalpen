import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { HelmetProvider } from 'react-helmet-async'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import CykelNavbar from '@/components/cykelhjalpen/CykelNavbar'
import CykelFooter from '@/components/cykelhjalpen/CykelFooter'
import { getRouterBasename, LanguageProvider, loadMessagesForLocation } from '@/lib/i18n'
import CykelSeoPage from '@/pages/cykelhjalpen/CykelSeoPage'
import WorkshopProfilePage from '@/pages/cykelhjalpen/WorkshopProfilePage'

const invoke = vi.hoisted(() => vi.fn())
vi.mock('@/integrations/supabase/client', () => ({ supabase: { functions: { invoke } } }))
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ isAuthenticated: false }) }))
vi.mock('@/hooks/usePageTracking', () => ({ trackClick: vi.fn() }))
vi.mock('@/lib/v2/events', () => ({ trackV2ClientEvent: vi.fn() }))
vi.mock('@/lib/v2/flags', () => ({ isV2FlagOn: async () => false }))

async function openPage(path: string) {
  window.history.replaceState(null, '', path)
  await loadMessagesForLocation()
  await act(async () => {
    render(
      <LanguageProvider>
        <HelmetProvider>
          <MemoryRouter basename={getRouterBasename()} initialEntries={[path]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
            <Routes>
              <Route path="/" element={<><CykelNavbar /><CykelFooter /></>} />
              <Route path="/verkstad/:slug" element={<WorkshopProfilePage />} />
              <Route path="/:guide" element={<CykelSeoPage />} />
            </Routes>
          </MemoryRouter>
        </HelmetProvider>
      </LanguageProvider>,
    )
  })
}

afterEach(() => {
  cleanup()
  window.history.replaceState(null, '', '/')
  invoke.mockReset()
})

function checkRequestLinks(expected: string) {
  const footer = within(screen.getByRole('contentinfo'))
  const quote = { name: /^(Få prisförslag|Get a quote)$/ }
  expect(screen.getByRole('link', quote)).toHaveAttribute('href', expected)
  fireEvent.click(screen.getByRole('button', { name: /^(Öppna meny|Open menu)$/ }))
  const links = screen.getAllByRole('link', quote)
  expect(links).toHaveLength(2)
  for (const link of links) expect(link).toHaveAttribute('href', expected)
  expect(footer.getByRole('link', { name: /^(Skicka cykelärende|Submit a bike request)$/ })).toHaveAttribute('href', expected)
}

describe('ärendelänkar i sidhuvud, mobilmeny och sidfot', () => {
  it.each([
    ['/cykelverkstad-ryd-linkoping', '/skicka-arende?stad=linkoping'],
    ['/bromsservice-norrkoping', '/skicka-arende?stad=norrkoping&problem=Bromsar'],
    ['/en/electric-bike-repair-linkoping', '/en/submit-request?stad=linkoping&problem=Elcykel-problem&cykel=Elcykel'],
  ])('behåller samma val som huvudknappen på %s', async (path, expected) => {
    await openPage(path)
    expect(screen.getByRole('link', { name: /^(Få prisförslag gratis|Get free quotes)$/ })).toHaveAttribute('href', expected)
    checkRequestLinks(expected)
  })

  it.each([
    ['/verkstad/test', 'Malmö', 'malmo', '/skicka-arende?stad=malmo'],
    ['/en/verkstad/test', 'Umeå', 'umea', '/en/submit-request?stad=umea'],
    ['/verkstad/test', 'Malmö', 'lund', '/skicka-arende'],
    ['/verkstad/test', 'Okänd', null, '/skicka-arende'],
  ])('använder bara en säker ort på %s (%s, %s)', async (path, city, city_slug, expected) => {
    const workshop = { slug: 'test', company_name: 'Testverkstaden', city, city_slug, published_review_count: 0 }
    invoke.mockResolvedValueOnce({ data: { workshop, reviews: [], indexable: false } })
    await openPage(path)
    expect(screen.getByRole('link', { name: 'Begär offert via Cykelhjälpen' })).toHaveAttribute('href', expected)
    checkRequestLinks(expected)
  })

  it('visar ingen verkstad när profilen är inaktiv', async () => {
    invoke.mockResolvedValueOnce({ data: null })
    await openPage('/verkstad/inaktiv')
    expect(screen.getByText('404')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Få prisförslag' })).toHaveAttribute('href', '/skicka-arende')
  })

  it.each([['/', '/skicka-arende'], ['/en', '/en/submit-request']])('behåller standardlänken på %s', async (path, expected) => {
    await openPage(path)
    checkRequestLinks(expected)
  })
})
