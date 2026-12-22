import type { ReactElement } from 'react'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { LanguageProvider } from '@/lib/i18n'
import { makeDefaultBikeRequest } from '@/lib/bikeRequestForm'
import BikeRequestStepContent from './BikeRequestStepContent'

vi.mock('./Turnstile', () => ({ default: () => null }))

const wrap = (ui: ReactElement) => render(
  <LanguageProvider>
    <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>{ui}</MemoryRouter>
  </LanguageProvider>,
)

const noop = vi.fn()

describe('BikeRequestStepContent description helper', () => {
  it('länkar till mallen vid beskrivningsfältet', () => {
    wrap(
      <BikeRequestStepContent
        step={1}
        form={makeDefaultBikeRequest()}
        files={[]}
        imagePreviews={[]}
        turnstileResetKey={0}
        update={noop}
        setStep={noop}
        onFiles={noop}
        onRemoveFile={noop}
        onTurnstileVerify={noop}
        onTurnstileExpire={noop}
      />,
    )

    const link = screen.getByRole('link', { name: 'Mall: så beskriver du cykelfelet' })
    expect(link).toHaveAttribute('href', '/blogg/beskriv-cykelfel-verkstad-mall')
    expect(screen.getByLabelText('Beskriv problemet')).toBeInTheDocument()
  })

  it('visar inte mallen på andra steg', () => {
    wrap(
      <BikeRequestStepContent
        step={0}
        form={makeDefaultBikeRequest()}
        files={[]}
        imagePreviews={[]}
        turnstileResetKey={0}
        update={noop}
        setStep={noop}
        onFiles={noop}
        onRemoveFile={noop}
        onTurnstileVerify={noop}
        onTurnstileExpire={noop}
      />,
    )

    expect(screen.queryByRole('link', { name: 'Mall: så beskriver du cykelfelet' })).not.toBeInTheDocument()
  })
})

describe('assisted quote request', () => {
  function request(step: number, description: string) {
    const update = vi.fn()
    const setStep = vi.fn()
    wrap(
      <BikeRequestStepContent
        step={step}
        form={{ ...makeDefaultBikeRequest(), description }}
        files={[]}
        imagePreviews={[]}
        turnstileResetKey={0}
        update={update}
        setStep={setStep}
        onFiles={noop}
        onRemoveFile={noop}
        onTurnstileVerify={noop}
        onTurnstileExpire={noop}
      />,
    )
    return { update, setStep }
  }

  it('visar förslag utan att ändra förfrågan eller gå vidare', () => {
    const { update, setStep } = request(1, 'Bromsarna tar dåligt')
    const category = screen.getByRole('button', { name: 'Välj kategorin Bromsar' })
    expect(category).toHaveAttribute('type', 'button')
    expect(update).not.toHaveBeenCalled()
    fireEvent.click(category)
    expect(update).toHaveBeenCalledExactlyOnceWith('repair_category', 'Bromsar')
    expect(setStep).not.toHaveBeenCalled()
  })

  it('lägger bara till meningen kunden klickar på', () => {
    const { update, setStep } = request(1, 'Bromsarna tar dåligt')
    const choice = screen.getByRole('button', { name: /Det gäller bakbromsen/ })
    expect(choice).toHaveAttribute('type', 'button')
    fireEvent.click(choice)
    expect(update).toHaveBeenCalledExactlyOnceWith('description', 'Bromsarna tar dåligt\nDet gäller bakbromsen.')
    expect(setStep).not.toHaveBeenCalled()
  })

  it('låter kunden granska och återvända till beskrivningen på sista steget', async () => {
    const { update, setStep } = request(3, 'Bromsarna tar dåligt\nDet gäller bakbromsen.')
    await waitFor(() => expect(screen.getByText('Bromsarna tar dåligt Det gäller bakbromsen.')).toBeVisible())
    fireEvent.click(screen.getByRole('button', { name: 'Ändra beskrivning' }))
    expect(setStep).toHaveBeenCalledExactlyOnceWith(1)
    expect(update).not.toHaveBeenCalled()
  })

  it('skyddar mot att snabbval överskrider formulärets teckengräns', () => {
    const { update } = request(1, 'a'.repeat(1999))
    const button = screen.getByRole('button', { name: '+ Punktering' })
    expect(button).toBeDisabled()
    fireEvent.click(button)
    expect(update).not.toHaveBeenCalled()
  })
})
