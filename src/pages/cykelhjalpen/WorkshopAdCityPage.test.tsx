import type { ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { HelmetProvider } from 'react-helmet-async'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { expect, it, vi } from 'vitest'
import { LanguageProvider } from '@/lib/i18n'
import WorkshopAdCityPage from './WorkshopAdCityPage'

const rpc = vi.hoisted(() => vi.fn())
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc } }))
vi.mock('@/components/cykelhjalpen/Reveal', () => ({ default: ({ children }: { children: ReactNode }) => children }))
vi.mock('@/lib/v2/pricing', () => ({
  useV2Pricing: () => ({ amountOre: 5000 }),
  formatKrFromOre: () => '50',
}))

it('uses the city total even when more requests are open than the twelve public examples', async () => {
  rpc.mockImplementation(async (name: string) => {
    if (name === 'get_cykel_public_stats') return { data: { workshops: 3, requests: 28, responses: 5 } }
    if (name === 'get_cykel_open_request_counts') return { data: [{ city: 'Lund', open_count: 16 }] }
    return { data: [] }
  })
  render(
    <QueryClientProvider client={new QueryClient()}>
      <HelmetProvider><LanguageProvider>
        <MemoryRouter initialEntries={['/annons/verkstad/lund']}>
          <Routes><Route path="/annons/verkstad/:citySlug" element={<WorkshopAdCityPage />} /></Routes>
        </MemoryRouter>
      </LanguageProvider></HelmetProvider>
    </QueryClientProvider>,
  )
  const cityLabel = await screen.findByText('Öppna jobb i Lund från de senaste 14 dagarna')
  expect(cityLabel.parentElement).toHaveTextContent('16')
  expect(rpc).not.toHaveBeenCalledWith('get_cykel_open_requests_teaser')
})
