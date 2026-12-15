import { useCallback, useEffect, useRef, useState } from 'react'
import { sessionPath, type PlayerView } from '../shared/protocol.ts'
import { joinSession } from './api.ts'
import { loadCredential, saveCredential } from './credentials.ts'
import { messageFor } from './join-messages.ts'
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
  const [credential, setCredential] = useState(() => loadCredential(sessionId)?.credential ?? null)
  // A visitor without a credential arrived by the session URL: join them (ticket 04, Scenario 18).
  if (!credential) return <JoinByUrl sessionId={sessionId} onJoined={setCredential} />
  return <Lobby sessionId={sessionId} credential={credential} />
}

type JoinState = { kind: 'joining' } | { kind: 'unavailable' } | { kind: 'error'; message: string }

function JoinByUrl({
  sessionId,
  onJoined,
}: {
  sessionId: string
  onJoined: (credential: string) => void
}) {
  const [state, setState] = useState<JoinState>({ kind: 'joining' })
  // Stable across retries and React's development double-run, so only one player is created.
  const requestId = useRef(crypto.randomUUID())

  const run = useCallback(async () => {
    const joined = await joinSession(sessionId, requestId.current)
    if (joined.ok) {
      saveCredential(sessionId, {
        playerId: joined.data.playerId,
        credential: joined.data.credential,
      })
      onJoined(joined.data.credential)
    } else if (joined.error === 'not-found' || joined.error === 'ended') {
      setState({ kind: 'unavailable' })
    } else {
      setState({ kind: 'error', message: messageFor(joined.error) })
    }
  }, [sessionId, onJoined])

  useEffect(() => {
    void run()
  }, [run])

  const retry = () => {
    setState({ kind: 'joining' })
    void run()
  }

  if (state.kind === 'unavailable') return <Unavailable />
  if (state.kind === 'error') {
    return (
      <main className="screen">
        <h1 className="type-heading">Couldn't join the session</h1>
        <p role="alert" className="type-body error">
          {state.message}
        </p>
        <button className="btn-primary" onClick={retry}>
          Try again
        </button>
        <button className="btn-secondary" onClick={() => navigate('/')}>
          Back to start
        </button>
      </main>
    )
  }
  return (
    <main className="screen">
      <p className="type-body">Joining…</p>
    </main>
  )
}

// Minimal lobby: code, URL and players. Ticket 05 adds Copy link, Share link and Start game;
// ticket 06 adds identity editing.
function Lobby({ sessionId, credential }: { sessionId: string; credential: string }) {
  const { view, status } = useSessionSocket(sessionId, credential)
  // The server refused the stored credential, for example because the session expired.
  if (status === 'rejected') return <Unavailable />

  const me = view?.players.find((p) => p.id === view.you)
  if (view && me?.membership === 'waiting') return <WaitingScreen me={me} code={view.code} />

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

// Minimal WF-09 for a player who joined during a round. Ticket 15 completes it. It must show
// no information about the round in progress (ticket 04, Scenario 19).
function WaitingScreen({ me, code }: { me: PlayerView; code: string }) {
  return (
    <main className="screen">
      <header className="status-bar">
        <span className="type-body">Misword / {code}</span>
      </header>
      <h1 className="type-heading">You're in!</h1>
      <p className="type-body">
        <span aria-hidden="true">{me.icon} </span>
        {me.handle}
      </p>
      <p className="type-body">A round is in progress</p>
      <p className="type-body">You join when the next round begins.</p>
    </main>
  )
}

// Ticket 04, Scenarios 23 and 24.
function Unavailable() {
  return (
    <main className="screen">
      <h1 className="type-heading">This session isn't available</h1>
      <p className="type-body">It may have ended or expired.</p>
      <button className="btn-primary" onClick={() => navigate('/')}>
        Back to start
      </button>
    </main>
  )
}
