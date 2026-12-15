import { useSyncExternalStore } from 'react'

// Two routes only (ADR 3), so a router library isn't needed.
export type Route = { name: 'landing' } | { name: 'session'; sessionId: string }

export function parseRoute(pathname: string): Route {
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

export function navigate(path: string): void {
  history.pushState(null, '', path)
  window.dispatchEvent(new PopStateEvent('popstate'))
}
