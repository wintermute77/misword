import { useCallback, useEffect, useRef, useState } from 'react'
import { animalName } from '../game/identity.ts'
import { ROUND_PHASES } from '../game/session.ts'
import {
  sessionPath,
  type ClientMessage,
  type PlayerView,
  type SessionView,
} from '../shared/protocol.ts'
import { IdentitySheet, type SaveIdentity } from './IdentitySheet.tsx'
import { joinSession } from './api.ts'
import { forgetCredential, loadCredential, saveCredential } from './credentials.ts'
import { messageFor } from './join-messages.ts'
import { LiveAnnouncer } from './LiveAnnouncer.tsx'
import { LobbyScreen } from './Lobby.tsx'
import { RevealScreen } from './RevealScreen.tsx'
import { RoundScreen } from './RoundScreen.tsx'
import { navigate } from './routing.ts'
import { phaseLabel } from './snapshot.ts'
import { useSessionSocket, type ConnectionStatus } from './useSessionSocket.ts'

const STATUS_TEXT: Record<ConnectionStatus, string> = {
  connecting: 'Connecting…',
  connected: 'Connected',
  reconnecting: 'Reconnecting…',
  failed: 'Connection lost',
  rejected: 'Not in this session',
  left: 'Leaving…',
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

function Lobby({ sessionId, credential }: { sessionId: string; credential: string }) {
  const { view, status, send, request, clockOffset } = useSessionSocket(sessionId, credential)
  const saveIdentity: SaveIdentity = useCallback(
    (identity) => request({ type: 'updateIdentity', requestId: crypto.randomUUID(), ...identity }),
    [request],
  )
  // After leaving, the credential no longer works: forget it and go to the start (ticket 15).
  useEffect(() => {
    if (status !== 'left') return
    forgetCredential(sessionId)
    navigate('/')
  }, [status, sessionId])
  // The server refused the stored credential, for example because the session expired.
  if (status === 'rejected') return <Unavailable />
  if (!view) {
    return (
      <main className="screen">
        <p className="type-body">{STATUS_TEXT[status]}</p>
      </main>
    )
  }

  const me = view.players.find((p) => p.id === view.you)
  // Waiting players, and players left out of the round in progress, see no round (ticket 10).
  const roundInProgress = ROUND_PHASES.includes(view.phase)
  if (me && (me.membership === 'waiting' || (roundInProgress && !view.inRound))) {
    return <WaitingScreen view={view} me={me} saveIdentity={saveIdentity} send={send} />
  }
  // Between rounds. Players who weren't in the round get the leaderboard only (ticket 15).
  if (view.leaderboard) {
    return (
      <>
        <LiveAnnouncer
          message={
            view.result
              ? `Round ${view.result.number} results are available`
              : `Leaderboard after round ${view.roundNumber}`
          }
        />
        <RevealScreen
          key={view.roundNumber}
          view={view}
          result={view.result}
          leaderboard={view.leaderboard}
          send={send}
        />
      </>
    )
  }
  if (view.round) {
    return (
      <>
        <LiveAnnouncer message={`Phase: ${phaseLabel(view.phase)}`} />
        <RoundScreen view={view} round={view.round} send={send} request={request} />
      </>
    )
  }

  return (
    <>
      <LiveAnnouncer message={`Phase: ${phaseLabel(view.phase)}`} />
      <LobbyScreen
        view={view}
        url={new URL(sessionPath(sessionId), location.origin).toString()}
        statusText={status === 'connected' ? null : STATUS_TEXT[status]}
        clockOffset={clockOffset}
        send={send}
        saveIdentity={saveIdentity}
      />
    </>
  )
}

// Minimal WF-09 for a player who joined during a round. Ticket 15 completes it. It must show
// no information about the round in progress (ticket 04, Scenario 19).
function WaitingScreen({
  view,
  me,
  saveIdentity,
  send,
}: {
  view: SessionView
  me: PlayerView
  saveIdentity: SaveIdentity
  send: (message: ClientMessage) => boolean
}) {
  const [editing, setEditing] = useState(false)
  const editButton = useRef<HTMLButtonElement>(null)
  const closeSheet = useCallback(() => {
    setEditing(false)
    editButton.current?.focus()
  }, [])

  return (
    <main className="screen">
      <header className="status-bar">
        <span className="type-body">Misword / {view.code}</span>
      </header>
      {/* WF-09 (ticket 15). */}
      <h1 className="type-heading">You're in!</h1>
      <p className="type-body">
        <span role="img" aria-label={animalName(me.icon)}>
          {me.icon}
        </span>{' '}
        {me.handle}
      </p>
      <p className="type-body">Round {view.roundNumber} is in progress</p>
      <p className="type-body">You join when the next round begins.</p>
      {/* Ticket 06, Scenario 11. */}
      <button ref={editButton} className="btn-secondary" onClick={() => setEditing(true)}>
        Edit identity
      </button>
      {/* The session owner can leave once ticket 19 adds ownership transfer. */}
      {!me.isOwner && (
        <button className="btn-secondary" onClick={() => send({ type: 'leaveSession' })}>
          Leave session
        </button>
      )}
      {editing && <IdentitySheet view={view} me={me} save={saveIdentity} onClose={closeSheet} />}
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
