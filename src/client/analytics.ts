import type { Route } from './routing.ts'

// Google Analytics through Google Tag Manager (ADR 12). GTM loads only after the player accepts
// the consent banner, and only in builds that set VITE_GTM_ID (production). Until then every
// function here does nothing.

export type Consent = 'granted' | 'denied'

const CONSENT_KEY = 'misword.analytics-consent'

type DataLayerEntry = Record<string, unknown>
declare global {
  interface Window {
    dataLayer?: DataLayerEntry[]
  }
}

const gtmId = (): string => import.meta.env.VITE_GTM_ID ?? ''

// Whether this build can load analytics at all. The banner is hidden when it can't.
export const analyticsConfigured = (): boolean => /^GTM-[A-Z0-9]+$/.test(gtmId())

export function getConsent(): Consent | null {
  try {
    const stored = localStorage.getItem(CONSENT_KEY)
    return stored === 'granted' || stored === 'denied' ? stored : null
  } catch {
    return null
  }
}

let loaded = false

// Injects the GTM container. Safe to call more than once.
export function loadAnalytics(): void {
  if (loaded || !analyticsConfigured() || getConsent() !== 'granted') return
  loaded = true
  window.dataLayer ??= []
  window.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' })
  const script = document.createElement('script')
  script.async = true
  script.src = `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(gtmId())}`
  document.head.appendChild(script)
}

// Saves the player's choice. Accepting loads GTM straight away. Withdrawing consent after GTM has
// loaded deletes Google's cookies and reloads the page, because a loaded container can't be
// unloaded.
export function setConsent(choice: Consent): void {
  try {
    localStorage.setItem(CONSENT_KEY, choice)
  } catch {
    // Private browsing can refuse storage: the choice then lasts until the page closes.
  }
  if (choice === 'granted') {
    loadAnalytics()
    return
  }
  clearGoogleCookies()
  if (loaded) location.reload()
}

function clearGoogleCookies(): void {
  const host = location.hostname
  // GA sets its cookies on the widest domain it can, so clear the host and every parent domain.
  const domains = host.split('.').map((_, i, parts) => parts.slice(i).join('.'))
  for (const cookie of document.cookie.split(';')) {
    const name = cookie.split('=')[0]!.trim()
    if (!/^(_ga|_gid|_gat)/.test(name)) continue
    for (const domain of ['', ...domains]) {
      const scope = domain ? `; domain=${domain}` : ''
      document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${scope}`
    }
  }
}

// Event names and their parameters. Nothing here may carry a session ID, session code, player
// ID, handle, role, item, clue, vote or guess (plan 19).
export type AnalyticsEvent =
  | { event: 'session_start' }
  | { event: 'session_join'; method: 'code' | 'link'; joined_as: 'active' | 'waiting' }
  | { event: 'join_failed'; method: 'code' | 'link'; reason: string }
  | { event: 'round_start'; round_number: number; player_count: number }
  | {
      event: 'round_complete'
      round_number: number
      player_count: number
      correct_votes: number
      incorrect_votes: number
      target_found: boolean
    }
  | { event: 'round_void'; round_number: number; reason: string }
  | { event: 'session_end'; rounds_scored: number; player_count: number }
  | { event: 'ownership_transfer'; trigger: 'manual' | 'automatic' }
  | { event: 'how_to_play_open'; source: 'landing' | 'menu' }
  | { event: 'invite_share'; method: 'copy' | 'share'; outcome: string }
  | { event: 'reconnect'; after: 'drop' | 'failure' }

export function track(entry: AnalyticsEvent): void {
  if (!loaded) return
  window.dataLayer?.push(entry)
}

// The path GA sees for each screen. The real session path carries the session ID, which is the
// only thing that guards a session, so it never leaves the device.
export function pagePath(route: Route): string {
  switch (route.name) {
    case 'join':
      return '/join'
    case 'session':
      return '/s/:session'
    default:
      return '/'
  }
}

export function trackPage(route: Route): void {
  if (!loaded) return
  const path = pagePath(route)
  window.dataLayer?.push({
    event: 'virtual_page_view',
    page_path: path,
    page_location: `${location.origin}${path}`,
    page_title: document.title,
  })
}

// Join method, carried from the join request to the first snapshot, which tells us whether the
// player joined as active or waiting. Module memory is enough: navigation never reloads the page.
let pendingJoin: 'code' | 'link' | null = null
export const noteJoin = (method: 'code' | 'link') => {
  pendingJoin = method
}
export function takePendingJoin(): 'code' | 'link' | null {
  const method = pendingJoin
  pendingJoin = null
  return method
}

// For tests only.
export function resetAnalyticsForTests(): void {
  loaded = false
  pendingJoin = null
  delete window.dataLayer
}
