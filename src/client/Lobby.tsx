import { useState } from 'react'
import { ANIMALS } from '../game/identity.ts'
import { countsTowardsStart, MIN_PLAYERS } from '../game/session.ts'
import type { ClientMessage, PlayerView, SessionView } from '../shared/protocol.ts'
import { CountdownOverlay } from './Countdown.tsx'
import { copyLink, shareLink, type InviteOutcome } from './invite.ts'

// WF-03A (session owner) and WF-03B (other players).
export function LobbyScreen({
  view,
  url,
  statusText,
  clockOffset,
  send,
}: {
  view: SessionView
  url: string
  statusText: string | null
  clockOffset: number
  send: (message: ClientMessage) => boolean
}) {
  const owner = view.players.find((p) => p.isOwner)
  const isOwner = owner?.id === view.you

  return (
    <main className="screen lobby">
      <header className="status-bar">
        <span className="type-heading">Misword</span>
        {statusText && <span className="type-body connection">{statusText}</span>}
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
            <PlayerRow key={p.id} player={p} isYou={p.id === view.you} />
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

      {view.phase === 'countdown' && view.countdownEndsAt !== null && (
        <CountdownOverlay
          roundNumber={view.roundNumber}
          endsAt={view.countdownEndsAt}
          clockOffset={clockOffset}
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
    setOutcome(await action(url))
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

const animalName = (emoji: string) => ANIMALS.find((a) => a.emoji === emoji)?.name ?? 'Player icon'

// Other players' rows have no controls (Scenario 12). Ticket 06 makes the player's own row open
// the identity sheet.
function PlayerRow({ player, isYou }: { player: PlayerView; isYou: boolean }) {
  return (
    <li className={player.connected ? 'player-row' : 'player-row is-disconnected'}>
      <span className="player-icon" role="img" aria-label={animalName(player.icon)}>
        {player.icon}
      </span>
      <span className="player-handle type-body">
        {player.handle}
        {isYou && ' (you)'}
      </span>
      {player.isOwner && <span className="owner-tag type-kicker">Owner</span>}
      {!player.connected && <span className="type-body hint">Disconnected</span>}
      <span className="type-score" aria-label={`Score ${player.score}`}>
        {player.score}
      </span>
    </li>
  )
}

function StartGame({
  view,
  send,
}: {
  view: SessionView
  send: (message: ClientMessage) => boolean
}) {
  const ready = view.players.filter(countsTowardsStart).length >= MIN_PLAYERS
  return (
    <>
      <button
        className="btn-primary"
        disabled={!ready}
        aria-describedby={ready ? undefined : 'start-hint'}
        onClick={() => send({ type: 'startRound', expectedRevision: view.revision })}
      >
        Start game
      </button>
      {!ready && (
        <p id="start-hint" className="type-body hint">
          At least three players are needed to start.
        </p>
      )}
    </>
  )
}
