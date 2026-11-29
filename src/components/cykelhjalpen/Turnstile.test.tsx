import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ComponentProps } from 'react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import Turnstile from './Turnstile'

const invoke = vi.hoisted(() => vi.fn())
vi.mock('@/integrations/supabase/client', () => ({ supabase: { functions: { invoke } } }))
vi.mock('@/lib/i18n', () => { const t = (text: string) => text; return { useT: () => t } })

const renderWidget = (props: ComponentProps<typeof Turnstile>) => render(
  <QueryClientProvider client={new QueryClient()}>
    <Turnstile {...props} />
  </QueryClientProvider>,
)

const flushQuery = () => act(async () => { await vi.advanceTimersByTimeAsync(2) })

beforeEach(() => {
  vi.useFakeTimers()
  invoke.mockReset().mockResolvedValue({ data: { siteKey: 'test-site-key' } })
  delete window.turnstile
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  delete window.turnstile
  document.querySelectorAll('script[src*="turnstile"]').forEach(s => s.remove())
})

it('times out a newly inserted stalled script and permits a fresh retry', async () => {
  const status = vi.fn()
  renderWidget({ onVerify: vi.fn(), onStatus: status, action: 'register_workshop' })
  await flushQuery()
  const original = document.querySelector('script[src*="turnstile"]')!
  expect(original).not.toBeNull()
  await act(async () => { await vi.advanceTimersByTimeAsync(12000) })
  expect(screen.getByRole('alert')).toHaveTextContent('Säkerhetskontrollen kunde inte laddas')
  expect(original.isConnected).toBe(false)
  expect(status).toHaveBeenCalledWith('failed')
  fireEvent.click(screen.getByRole('button', { name: 'Försök igen' }))
  await act(async () => {})
  const replacement = document.querySelector('script[src*="turnstile"]')!
  expect(replacement).not.toBe(original)
  window.turnstile = { render: vi.fn(() => 'widget'), remove: vi.fn(), reset: vi.fn() }
  await act(async () => { fireEvent.load(replacement) })
  expect(window.turnstile.render).toHaveBeenCalledWith(expect.any(HTMLElement), expect.objectContaining({ action: 'register_workshop' }))
  expect(screen.queryByRole('alert')).toBeNull()
}, 20000)

it('reports actual verification and expiration, and ignores stale callbacks after unmount', async () => {
  let options: Record<string, unknown> = {}
  window.turnstile = { render: vi.fn((_el, opts) => { options = opts; return 'widget' }), remove: vi.fn(), reset: vi.fn() }
  const verify = vi.fn(); const expire = vi.fn(); const status = vi.fn()
  const view = renderWidget({ onVerify: verify, onExpire: expire, onStatus: status })
  await flushQuery()
  expect(status).not.toHaveBeenCalled()
  act(() => { (options.callback as (token: string) => void)('test-token') })
  expect(verify).toHaveBeenCalledWith('test-token')
  expect(status).toHaveBeenCalledWith('ready')
  act(() => { (options['expired-callback'] as () => void)() })
  expect(status).toHaveBeenLastCalledWith('expired')
  view.unmount()
  ;(options.callback as (token: string) => void)('stale-token')
  expect(verify).toHaveBeenCalledTimes(1)
})

it('offers help when the service is unavailable and retries without bypassing verification', async () => {
  invoke.mockResolvedValueOnce({ data: null, error: new Error('Service unavailable') })
  const verify = vi.fn()
  window.turnstile = { render: vi.fn(() => 'widget'), remove: vi.fn(), reset: vi.fn() }
  renderWidget({ onVerify: verify })
  await flushQuery()
  expect(screen.getByRole('alert')).toHaveTextContent('Formuläret kan inte skickas just nu')
  expect(screen.getByRole('link', { name: /Kontakta oss/ })).toHaveAttribute('href', 'mailto:info@auroramedia.se')
  expect(window.turnstile.render).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'Försök igen' }))
  await flushQuery()
  expect(window.turnstile.render).toHaveBeenCalledOnce()
  expect(verify).not.toHaveBeenCalled()
  expect(screen.queryByRole('alert')).toBeNull()
})
