import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getConsent, resetAnalyticsForTests } from './analytics.ts'
import { CONSENT_TEXT, ConsentBanner } from './ConsentBanner.tsx'

const gtmScripts = () => document.querySelectorAll('script[src*="googletagmanager.com/gtm.js"]')

beforeEach(() => vi.stubEnv('VITE_GTM_ID', 'GTM-TEST123'))
afterEach(() => {
  cleanup()
  vi.unstubAllEnvs()
  resetAnalyticsForTests()
  localStorage.clear()
  for (const script of gtmScripts()) script.remove()
})

describe('ConsentBanner', () => {
  it('asks a player who has not chosen yet, without loading GTM', () => {
    render(<ConsentBanner />)
    expect(screen.getByText(CONSENT_TEXT)).toBeTruthy()
    expect(gtmScripts()).toHaveLength(0)
  })

  it('loads GTM and hides itself when the player allows analytics', () => {
    render(<ConsentBanner />)
    fireEvent.click(screen.getByRole('button', { name: 'Allow' }))
    expect(getConsent()).toBe('granted')
    expect(gtmScripts()).toHaveLength(1)
    expect(screen.queryByText(CONSENT_TEXT)).toBeNull()
  })

  it('loads nothing and hides itself when the player declines', () => {
    render(<ConsentBanner />)
    fireEvent.click(screen.getByRole('button', { name: 'No thanks' }))
    expect(getConsent()).toBe('denied')
    expect(gtmScripts()).toHaveLength(0)
    expect(screen.queryByText(CONSENT_TEXT)).toBeNull()
  })

  it('does not ask again once the player has chosen, unless reopened', () => {
    localStorage.setItem('misword.analytics-consent', 'denied')
    const { rerender } = render(<ConsentBanner />)
    expect(screen.queryByText(CONSENT_TEXT)).toBeNull()
    rerender(<ConsentBanner open />)
    expect(screen.getByText(CONSENT_TEXT)).toBeTruthy()
  })

  it('never shows in a build without a container ID', () => {
    vi.stubEnv('VITE_GTM_ID', '')
    render(<ConsentBanner />)
    expect(screen.queryByText(CONSENT_TEXT)).toBeNull()
  })
})
