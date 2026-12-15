import { useEffect, useState, type ReactNode } from 'react'
import { animalName } from '../game/identity.ts'
import type { ClientMessage, RoundView, SessionView } from '../shared/protocol.ts'
import { phaseLabel } from './snapshot.ts'

// WF-06A (insider) and WF-06B (guesser), and the same screen during voting (WF-07A, WF-07B).
// Role parity: both roles render exactly the same structure. Every row keeps its badge and
// selection slots, and empty guidance lines keep their height, so nothing moves when a choice
// is made (Scenario 27) and the two roles' screens have the same shape (Scenario 16).
// Nothing here is announced automatically: the role and target are read only on request
// (Scenario 31).

// How long a tap shows before the server confirms it. A refusal puts the old choice back.
const PENDING_MS = 3000

type Pending = { revision: number } & (
  { kind: 'player'; id: string } | { kind: 'item'; index: number }
)

const ROLE_TEXT = {
  insider: { title: 'You are an insider', aim: 'Conceal the target' },
  guesser: { title: 'You are the guesser', aim: 'Find the target. Blend in.' },
} as const

export function RoundScreen({
  view,
  round,
  send,
}: {
  view: SessionView
  round: RoundView
  send: (message: ClientMessage) => boolean
}) {
  const isInsider = round.role === 'insider'
  const isOwner = view.players.find((p) => p.id === view.you)?.isOwner ?? false
  const byId = new Map(view.players.map((p) => [p.id, p]))

  // A tap shows at once; the next snapshot (a newer revision) is the truth.
  const [pending, setPending] = useState<Pending | null>(null)
  const live = pending?.revision === view.revision ? pending : null
  useEffect(() => {
    if (!live) return
    const timer = setTimeout(() => setPending(null), PENDING_MS)
    return () => clearTimeout(timer)
  }, [live])
  const selectedPlayerId = live?.kind === 'player' ? live.id : round.selectedPlayerId
  const selectedItemIndex = live?.kind === 'item' ? live.index : round.selectedItemIndex

  const chooseItem = (index: number) => {
    if (send({ type: 'chooseItem', round: round.number, index })) {
      setPending({ kind: 'item', index, revision: view.revision })
    }
  }
  const chooseSuspect = (id: string) => {
    if (send({ type: 'chooseSuspect', round: round.number, playerId: id })) {
      setPending({ kind: 'player', id, revision: view.revision })
    }
  }

  const [endingFrom, setEndingFrom] = useState<number | null>(null)
  const ending = endingFrom === view.revision

  return (
    <main className="screen round-screen">
      <header className="status-bar">
        <span className="phase-pill type-kicker">
          Round {round.number} / {phaseLabel(view.phase)}
        </span>
        <span className="type-body connection">{view.code}</span>
      </header>

      <section className="role-text">
        <p className="type-heading">{ROLE_TEXT[round.role].title}</p>
        <p className="type-body hint">{ROLE_TEXT[round.role].aim}</p>
      </section>

      <ChoiceSection
        id="items"
        heading="Items"
        guidance={isInsider ? 'Target marked' : 'Tap to select target'}
        selectable={!isInsider}
      >
        {round.items.map((item, index) => {
          const isTarget = round.targetIndex === index
          const selected = selectedItemIndex === index
          return (
            <ChoiceRow
              key={index}
              name="round-item"
              selectable={!isInsider}
              checked={selected}
              onChoose={() => chooseItem(index)}
              state={isTarget ? 'is-target' : selected ? 'is-selected' : ''}
              label={<span className="choice-label type-item">{item}</span>}
              badge={isTarget ? 'Target' : selected ? 'Selected' : ''}
            />
          )
        })}
      </ChoiceSection>

      <ChoiceSection
        id="speaking-order"
        heading="Speaking order"
        guidance={isInsider ? 'Tap to select suspect' : ''}
        selectable={isInsider}
      >
        {round.speakingOrder.map((id, index) => {
          const player = byId.get(id)
          const isMe = id === view.you
          const selected = selectedPlayerId === id
          return (
            <ChoiceRow
              key={id}
              name="round-suspect"
              selectable={isInsider}
              disabled={isMe}
              checked={selected}
              onChoose={() => chooseSuspect(id)}
              state={selected ? 'is-selected' : isMe ? 'is-me' : ''}
              label={
                <>
                  <span className="choice-number type-body">{index + 1}.</span>
                  <span
                    className="player-icon"
                    role="img"
                    aria-label={animalName(player?.icon ?? '')}
                  >
                    {player?.icon}
                  </span>
                  <span className="choice-label type-body">
                    {player?.handle}
                    {isMe && ' (you)'}
                  </span>
                </>
              }
              badge={selected ? 'Selected' : isMe ? ordinal(index + 1) : ''}
            />
          )
        })}
      </ChoiceSection>

      <footer className="lobby-footer round-footer">
        {view.phase === 'clues' && isOwner ? (
          <button
            className="btn-primary"
            disabled={ending}
            onClick={() => {
              if (send({ type: 'endClues', round: round.number })) setEndingFrom(view.revision)
            }}
          >
            End clues
          </button>
        ) : (
          <p className="type-body hint">
            {view.phase === 'clues' ? 'Waiting for clues to finish' : ''}
          </p>
        )}
      </footer>
    </main>
  )
}

// A heading, a guidance line (kept even when empty) and a list that is a group of options only
// when the player can choose from it (Scenario 32).
function ChoiceSection({
  id,
  heading,
  guidance,
  selectable,
  children,
}: {
  id: string
  heading: string
  guidance: string
  selectable: boolean
  children: ReactNode
}) {
  return (
    <section className="choice-section">
      <h2 id={`${id}-heading`} className="type-kicker">
        {heading}
      </h2>
      <p className="choice-guidance type-body hint">{guidance}</p>
      <div
        role={selectable ? 'radiogroup' : undefined}
        aria-labelledby={selectable ? `${id}-heading` : undefined}
      >
        <ol className="choice-list">{children}</ol>
      </div>
    </section>
  )
}

function ChoiceRow({
  name,
  selectable,
  disabled = false,
  checked,
  onChoose,
  state,
  label,
  badge,
}: {
  name: string
  selectable: boolean
  disabled?: boolean
  checked: boolean
  onChoose: () => void
  state: string
  label: ReactNode
  badge: string
}) {
  const contents = (
    <>
      {label}
      <span className="choice-badge type-kicker">{badge}</span>
      {/* Every row has a mark of the same size, so selectable and read-only rows match. */}
      <span className="choice-slot">
        {selectable ? (
          <input
            className="choice-mark"
            type="radio"
            name={name}
            checked={checked}
            disabled={disabled}
            onChange={onChoose}
          />
        ) : (
          <span className="choice-mark" aria-hidden="true" />
        )}
      </span>
    </>
  )
  return (
    <li className={`choice-row ${state}`.trim()}>
      {selectable ? (
        <label className="choice-hit">{contents}</label>
      ) : (
        <div className="choice-hit">{contents}</div>
      )}
    </li>
  )
}

function ordinal(n: number): string {
  const teen = n % 100 >= 11 && n % 100 <= 13
  const suffix = teen
    ? 'th'
    : n % 10 === 1
      ? 'st'
      : n % 10 === 2
        ? 'nd'
        : n % 10 === 3
          ? 'rd'
          : 'th'
  return `${n}${suffix}`
}
