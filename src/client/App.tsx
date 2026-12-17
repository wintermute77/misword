import { useEffect } from 'react'
import { trackPage } from './analytics.ts'
import { JoinPage } from './JoinPage.tsx'
import { LandingPage } from './LandingPage.tsx'
import { LobbyPage } from './LobbyPage.tsx'
import { parseRoute, usePathname } from './routing.ts'

export function App() {
  const pathname = usePathname()
  const route = parseRoute(pathname)
  useEffect(() => trackPage(parseRoute(pathname)), [pathname])
  switch (route.name) {
    case 'join':
      return <JoinPage />
    case 'session':
      // Keyed by session, so moving between sessions starts a fresh connection.
      return <LobbyPage key={route.sessionId} sessionId={route.sessionId} />
    default:
      return <LandingPage />
  }
}
