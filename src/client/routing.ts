import { useSyncExternalStore } from 'react'

// Three routes, so a router library isn't needed (ADR 3).
export type Route = { name: 'landing' } | { name: 'join' } | { name: 'session'; sessionId: string }

export function parseRoute(pathname: string): Route {
  if (/^\/join\/?$/.test(pathname)) return { name: 'join' }
  const match = pathname.match(/^\/s\/([^/]+)\/?$/)
  return match?.[1]
    ? { name: 'session', sessionId: decodeURIComponent(match[1]) }
    : { name: 'landing' }
}

const subscribe = (onChange: () => void) => {
  window.addEventListener('popstate', onChange)
  return () => window.removeEventListener('popstate', onChange)
}

export function usePathname(): string {
  return useSyncExternalStore(subscribe, () => location.pathname)
}

export const SESSION_GONE_TEXT = 'This session has ended or expired. Start or join a new session.'

// The notice passed to the landing screen by navigate(), if any.
export const landingNotice = (): string | null =>
  (history.state as { notice?: string } | null)?.notice ?? null

// `state` carries a notice for the next screen, such as why a session couldn't be resumed.
export function navigate(path: string, state: unknown = null): void {
  history.pushState(state, '', path)
  window.dispatchEvent(new PopStateEvent('popstate'))
}
