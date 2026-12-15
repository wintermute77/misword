import { useState } from 'react'
import { LiveAnnouncer } from './LiveAnnouncer.tsx'
import { navigate, parseRoute, usePathname } from './routing.ts'
import { phaseLabel } from './snapshot.ts'
import { useSessionSocket, type ConnectionStatus } from './useSessionSocket.ts'

export function App() {
  const route = parseRoute(usePathname())
  return route.name === 'session' ? <SessionPage sessionId={route.sessionId} /> : <LandingPage />
}

// Temporary landing page. Ticket 03 replaces it with WF-01.
function LandingPage() {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function createTestSession() {
    setPending(true)
    setError(null)
    try {
      const res = await fetch('/api/sessions', { method: 'POST' })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const { sessionId } = (await res.json()) as { sessionId: string }
      navigate(`/s/${encodeURIComponent(sessionId)}`)
    } catch {
      setError('Could not create a session. Try again.')
      setPending(false)
    }
  }

  return (
    <main className="screen">
      <h1 className="type-masthead">MISWORD</h1>
      <p className="type-body">Development build: live connection test.</p>
      <button className="btn-primary" onClick={createTestSession} disabled={pending}>
        {pending ? 'Creating…' : 'Create test session'}
      </button>
      {error && (
        <p role="alert" className="type-body error">
          {error}
        </p>
      )}
    </main>
  )
}

const STATUS_TEXT: Record<ConnectionStatus, string> = {
  connecting: 'Connecting…',
  connected: 'Connected',
  reconnecting: 'Reconnecting…',
  failed: 'Connection lost',
}

function SessionPage({ sessionId }: { sessionId: string }) {
  const { view, status } = useSessionSocket(sessionId)

  return (
    <main className="screen">
      <header className="status-bar">
        <span className="phase-pill type-kicker">{view ? phaseLabel(view.phase) : '…'}</span>
        <span className="type-body connection">{STATUS_TEXT[status]}</span>
      </header>
      <LiveAnnouncer message={view ? `Phase: ${phaseLabel(view.phase)}` : ''} />

      <h2 className="type-heading">Connected browsers</h2>
      {view ? (
        <ol className="connection-list">
          {view.connections.map((c, index) => (
            <li key={c.id} className="connection-row type-body">
              <span className="type-score">{String(index + 1).padStart(2, '0')}</span>
              <span>
                Browser {index + 1}
                {c.you && ' (you)'}
              </span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="type-body">Joining…</p>
      )}
      <p className="type-body hint">
        Open this page in other browsers to see the list update live.
      </p>
    </main>
  )
}
