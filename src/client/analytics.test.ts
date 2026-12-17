import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  getConsent,
  loadAnalytics,
  pagePath,
  resetAnalyticsForTests,
  setConsent,
  track,
  trackPage,
} from './analytics.ts'

const gtmScripts = () => document.querySelectorAll('script[src*="googletagmanager.com/gtm.js"]')

beforeEach(() => {
  vi.stubEnv('VITE_GTM_ID', 'GTM-TEST123')
})
afterEach(() => {
  vi.unstubAllEnvs()
  resetAnalyticsForTests()
  localStorage.clear()
  for (const script of gtmScripts()) script.remove()
})

describe('loading', () => {
  it('loads nothing before the player chooses', () => {
    loadAnalytics()
    track({ event: 'session_start' })
    expect(gtmScripts()).toHaveLength(0)
    expect(window.dataLayer).toBeUndefined()
  })

  it('loads nothing after the player declines', () => {
    setConsent('denied')
    loadAnalytics()
    expect(getConsent()).toBe('denied')
    expect(gtmScripts()).toHaveLength(0)
  })

  it('loads GTM once when the player accepts', () => {
    setConsent('granted')
    loadAnalytics()
    expect(gtmScripts()).toHaveLength(1)
    expect(gtmScripts()[0]!.getAttribute('src')).toContain('id=GTM-TEST123')
  })

  it('loads nothing in a build without a container ID, even with consent', () => {
    vi.stubEnv('VITE_GTM_ID', '')
    setConsent('granted')
    expect(gtmScripts()).toHaveLength(0)
  })

  it('deletes Google cookies when the player declines', () => {
    document.cookie = '_ga=GA1.1.123; path=/'
    document.cookie = 'other=1; path=/'
    setConsent('denied')
    expect(document.cookie).not.toContain('_ga=')
    expect(document.cookie).toContain('other=1')
  })
})

describe('events', () => {
  it('pushes events to the data layer once loaded', () => {
    setConsent('granted')
    track({ event: 'round_start', round_number: 1, player_count: 4 })
    expect(window.dataLayer).toContainEqual({
      event: 'round_start',
      round_number: 1,
      player_count: 4,
    })
  })

  it('never sends the session ID in a page path', () => {
    expect(pagePath({ name: 'session', sessionId: 'secret-session-id' })).toBe('/s/:session')
    expect(pagePath({ name: 'join' })).toBe('/join')
    expect(pagePath({ name: 'landing' })).toBe('/')

    history.pushState(null, '', '/s/secret-session-id')
    setConsent('granted')
    trackPage({ name: 'session', sessionId: 'secret-session-id' })
    expect(JSON.stringify(window.dataLayer)).not.toContain('secret-session-id')
    expect(window.dataLayer).toContainEqual(
      expect.objectContaining({ event: 'virtual_page_view', page_path: '/s/:session' }),
    )
    history.pushState(null, '', '/')
  })
})
