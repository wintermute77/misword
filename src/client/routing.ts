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

export function navigate(path: string): void {
  history.pushState(null, '', path)
  window.dispatchEvent(new PopStateEvent('popstate'))
}
