import { sessionPath } from '../shared/protocol.ts'
import { loadCredential } from './credentials.ts'
import { LiveAnnouncer } from './LiveAnnouncer.tsx'
import { navigate } from './routing.ts'
import { phaseLabel } from './snapshot.ts'
import { useSessionSocket, type ConnectionStatus } from './useSessionSocket.ts'

const STATUS_TEXT: Record<ConnectionStatus, string> = {
  connecting: 'Connecting…',
  connected: 'Connected',
  reconnecting: 'Reconnecting…',
  failed: 'Connection lost',
  rejected: 'Not in this session',
}

export function LobbyPage({ sessionId }: { sessionId: string }) {
  const stored = loadCredential(sessionId)
  // Ticket 04 adds joining by link. Until then, a visitor without a credential can't take part.
  if (!stored) return <NotInSession />
  return <Lobby sessionId={sessionId} credential={stored.credential} />
}

// Minimal lobby for ticket 03: code, URL and players. Ticket 05 adds Copy link, Share link and
// Start game; ticket 06 adds identity editing.
function Lobby({ sessionId, credential }: { sessionId: string; credential: string }) {
  const { view, status } = useSessionSocket(sessionId, credential)
  if (status === 'rejected') return <NotInSession />

  const url = new URL(sessionPath(sessionId), location.origin).toString()

  return (
    <main className="screen">
      <header className="status-bar">
        <span className="phase-pill type-kicker">{view ? phaseLabel(view.phase) : '…'}</span>
        <span className="type-body connection">{STATUS_TEXT[status]}</span>
      </header>
      <LiveAnnouncer message={view ? `Phase: ${phaseLabel(view.phase)}` : ''} />

      {view ? (
        <>
          <section className="invite" aria-label="Invitation">
            <p className="type-kicker">Session code</p>
            <p className="type-code session-code">{view.code}</p>
            <label className="type-kicker" htmlFor="session-url">
              Session link
            </label>
            <input
              id="session-url"
              className="url-field type-body"
              readOnly
              value={url}
              onFocus={(e) => e.currentTarget.select()}
            />
          </section>

          <h2 className="type-heading">Players ({view.players.length})</h2>
          <ol className="player-list">
            {view.players.map((p) => (
              <li key={p.id} className="player-row type-body">
                <span className="player-icon" aria-hidden="true">
                  {p.icon}
                </span>
                <span className="player-handle">
                  {p.handle}
                  {p.id === view.you && ' (you)'}
                </span>
                {p.isOwner && <span className="owner-tag type-kicker">Owner</span>}
                <span className="type-score">{p.score}</span>
              </li>
            ))}
          </ol>
        </>
      ) : (
        <p className="type-body">Joining…</p>
      )}
    </main>
  )
}

function NotInSession() {
  return (
    <main className="screen">
      <h1 className="type-heading">You're not in this session</h1>
      <p className="type-body">This device has no place in this session.</p>
      <button className="btn-primary" onClick={() => navigate('/')}>
        Back to start
      </button>
    </main>
  )
}
