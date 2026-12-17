import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { animalName, canEditIdentity } from '../game/identity.ts'
import { countsTowardsStart, MIN_PLAYERS } from '../game/session.ts'
import type { ClientMessage, PlayerView, SessionView } from '../shared/protocol.ts'
import { CountdownOverlay } from './Countdown.tsx'
import { IdentitySheet, type SaveIdentity } from './IdentitySheet.tsx'
import { track } from './analytics.ts'
import { copyLink, shareLink, type InviteOutcome } from './invite.ts'

const START_PENDING_MS = 5000

// WF-03A (session owner) and WF-03B (other players).
export function LobbyScreen({
  view,
  url,
  statusText,
  clockOffset,
  send,
  saveIdentity,
  menu,
}: {
  view: SessionView
  url: string
  statusText: string | null
  clockOffset: number
  send: (message: ClientMessage) => boolean
  saveIdentity: SaveIdentity
  // The overflow menu button (ticket 17).
  menu?: ReactNode
}) {
  const owner = view.players.find((p) => p.isOwner)
  const isOwner = owner?.id === view.you
  const me = view.players.find((p) => p.id === view.you)
  const canEdit = me !== undefined && canEditIdentity(view.phase, me.membership, view.inRound)
  const counting = view.phase === 'countdown' && view.countdownEndsAt !== null
  const [editing, setEditing] = useState(false)
  const ownRow = useRef<HTMLButtonElement>(null)
  const closeSheet = useCallback(() => {
    setEditing(false)
    ownRow.current?.focus()
  }, [])

  return (
    <main className="screen lobby">
      <header className="status-bar">
        <span className="type-heading">Misword</span>
        <span className="status-actions">
          {statusText && <span className="type-body connection">{statusText}</span>}
          {/* During the countdown the menu sits on the overlay instead. */}
          {!counting && menu}
        </span>
      </header>

      <Invite code={view.code} url={url} />

      <section aria-labelledby="players-heading">
        <div className="players-header">
          <h2 id="players-heading" className="type-heading">
            Players ({view.players.length})
          </h2>
          <span className="type-kicker" aria-hidden="true">
            Score
          </span>
        </div>
        <ol className="player-list">
          {view.players.map((p) => (
            <PlayerRow
              key={p.id}
              player={p}
              isYou={p.id === view.you}
              onEdit={p.id === view.you && canEdit ? () => setEditing(true) : undefined}
              editRef={p.id === view.you ? ownRow : undefined}
            />
          ))}
        </ol>
      </section>

      <footer className="lobby-footer">
        {owner && <p className="type-body hint">{owner.handle} is owner</p>}
        {isOwner ? (
          <StartGame view={view} send={send} />
        ) : (
          <p className="type-body">
            Waiting for {owner?.handle ?? 'the session owner'} to start the game…
          </p>
        )}
      </footer>

      {/* Closes by itself if a round starts while it is open (Scenario 19). */}
      {editing && canEdit && me && (
        <IdentitySheet view={view} me={me} save={saveIdentity} onClose={closeSheet} />
      )}

      {counting && (
        <CountdownOverlay
          roundNumber={view.roundNumber}
          endsAt={view.countdownEndsAt!}
          clockOffset={clockOffset}
          menu={menu}
        />
      )}
    </main>
  )
}

const COPY_MESSAGES: Partial<Record<InviteOutcome, string>> = {
  copied: 'Link copied',
  'copy-failed': "Couldn't copy the link. Select it below to copy it yourself.",
}

function Invite({ code, url }: { code: string; url: string }) {
  const [outcome, setOutcome] = useState<InviteOutcome | null>(null)
  const run = async (action: (url: string) => Promise<InviteOutcome>) => {
    setOutcome(null)
    const result = await action(url)
    setOutcome(result)
    track({
      event: 'invite_share',
      method: action === copyLink ? 'copy' : 'share',
      outcome: result,
    })
  }

  return (
    <section className="invite" aria-label="Invitation">
      <p className="type-kicker">Session code</p>
      <p className="type-code session-code">{code}</p>
      <div className="invite-actions">
        <button className="btn-secondary" onClick={() => void run(copyLink)}>
          Copy link
        </button>
        <button className="btn-secondary" onClick={() => void run(shareLink)}>
          Share link
        </button>
      </div>
      <p className={outcome === 'copy-failed' ? 'type-body error' : 'type-body hint'} role="status">
        {(outcome && COPY_MESSAGES[outcome]) ?? ''}
      </p>
      {outcome === 'copy-failed' && (
        <input
          className="url-field type-body"
          aria-label="Session link"
          readOnly
          value={url}
          onFocus={(e) => e.currentTarget.select()}
        />
      )}
    </section>
  )
}

// Other players' rows have no controls (ticket 05, Scenario 12). The player's own row opens the
// identity sheet, except while they are playing in a round (ticket 06, Scenarios 10 and 19).
function PlayerRow({
  player,
  isYou,
  onEdit,
  editRef,
}: {
  player: PlayerView
  isYou: boolean
  onEdit: (() => void) | undefined
  editRef: React.RefObject<HTMLButtonElement | null> | undefined
}) {
  const identity = (
    <>
      <span className="player-icon" role="img" aria-label={animalName(player.icon)}>
        {player.icon}
      </span>
      <span className="player-handle type-body">
        {player.handle}
        {isYou && ' (you)'}
      </span>
    </>
  )
  return (
    <li className={player.connected ? 'player-row' : 'player-row is-disconnected'}>
      {onEdit ? (
        <button
          ref={editRef}
          className="player-identity is-editable"
          onClick={onEdit}
          aria-label={`Edit your identity, ${player.handle}`}
        >
          {identity}
          <span className="edit-hint type-kicker" aria-hidden="true">
            Edit
          </span>
        </button>
      ) : (
        <span className="player-identity">{identity}</span>
      )}
      {player.isOwner && <span className="owner-tag type-kicker">Owner</span>}
      {!player.connected && <span className="type-body hint">Disconnected</span>}
      <span className="type-score" aria-label={`Score ${player.score}`}>
        {player.score}
      </span>
    </li>
  )
}

// Start game in the lobby, and Next round on the reveal (ticket 13).
export function StartGame({
  view,
  send,
  label = 'Start game',
}: {
  view: SessionView
  send: (message: ClientMessage) => boolean
  label?: string
}) {
  const ready = view.players.filter(countsTowardsStart).length >= MIN_PLAYERS
  // The revision a start request was sent from. The button ignores taps until a newer snapshot
  // arrives, or for at most START_PENDING_MS if the server refuses the start (ticket 10,
  // Scenario 15). The server refuses a repeated request too.
  const [pendingFrom, setPendingFrom] = useState<number | null>(null)
  const pending = pendingFrom === view.revision
  useEffect(() => {
    if (!pending) return
    const timer = setTimeout(() => setPendingFrom(null), START_PENDING_MS)
    return () => clearTimeout(timer)
  }, [pending])

  return (
    <>
      <button
        className="btn-primary"
        disabled={!ready || pending}
        aria-describedby={ready ? undefined : 'start-hint'}
        onClick={() => {
          if (pending) return
          if (send({ type: 'startRound', expectedRevision: view.revision })) {
            setPendingFrom(view.revision)
          }
        }}
      >
        {label}
      </button>
      {!ready && (
        <p id="start-hint" className="type-body hint">
          At least three players are needed to start.
        </p>
      )}
    </>
  )
}
