import { describe, expect, it } from 'vitest'
import { installStorageFallback, storageWorks } from './storageFallback'

const blocked = () => { throw new DOMException('The operation is insecure.', 'SecurityError') }

describe('storageFallback', () => {
  it('rör inte fungerande lagring', () => {
    const target = { localStorage: window.localStorage, sessionStorage: window.sessionStorage } as unknown as Window
    expect(installStorageFallback(target)).toEqual([])
    expect(target.localStorage).toBe(window.localStorage)
  })

  it('byter blockerad lagring mot minne som fungerar', () => {
    const target = {} as Window
    Object.defineProperty(target, 'localStorage', { get: blocked, configurable: true })
    Object.defineProperty(target, 'sessionStorage', { get: blocked, configurable: true })
    expect(installStorageFallback(target)).toEqual(['localStorage', 'sessionStorage'])
    target.localStorage.setItem('a', '1')
    expect(target.localStorage.getItem('a')).toBe('1')
    expect(target.localStorage.length).toBe(1)
    expect(target.localStorage.key(0)).toBe('a')
    target.localStorage.removeItem('a')
    expect(target.localStorage.getItem('a')).toBeNull()
  })

  it('behåller lagring som går att läsa även om den är full', () => {
    const full = { getItem: () => 'session', setItem: () => { throw new DOMException('full', 'QuotaExceededError') } } as unknown as Storage
    expect(storageWorks(() => full)).toBe(true)
  })

  it('räknar lagring som kastar vid läsning som blockerad', () => {
    const throwingRead = { getItem: blocked } as unknown as Storage
    expect(storageWorks(() => throwingRead)).toBe(false)
  })
})
