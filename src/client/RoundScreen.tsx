import { useEffect, useState, type ReactNode } from 'react'
import { animalName } from '../game/identity.ts'
import type { ClientMessage, RoundView, SessionView } from '../shared/protocol.ts'
import { phaseLabel } from './snapshot.ts'
import type { RequestResult } from './useSessionSocket.ts'

// WF-06A (insider) and WF-06B (guesser), and the same screen during voting (WF-07A, WF-07B).
// Role parity: both roles render exactly the same structure. Every row keeps its badge and
// selection slots, and empty guidance lines keep their height, so nothing moves when a choice
// is made (Scenario 27) and the two roles' screens have the same shape (Scenario 16).
// Nothing here is announced automatically: the role and target are read only on request
// (Scenario 31).

// Shown when a confirmation is refused or gets no reply (ticket 12, Scenario 20).
export const CONFIRM_FAILED = "Couldn't confirm. Check your connection and try again."

// How long a tap shows before the server confirms it. A refusal puts the old choice back.
const PENDING_MS = 3000

type Pending = { revision: number } & (
  { kind: 'player'; id: string } | { kind: 'item'; index: number }
)

// The subtitle says what to do next, in plain words (feedback ticket 03).
const ROLE_TEXT = {
  insider: {
    title: 'You are an insider',
    aim: 'Think of a word that links to the highlighted target word',
  },
  guesser: {
    title: 'You are the guesser',
    aim: 'Guess the target word, and think of a word that links to it',
  },
} as const

export function RoundScreen({
  view,
  round,
  send,
  request,
  menu,
}: {
  view: SessionView
  round: RoundView
  send: (message: ClientMessage) => boolean
  request: (message: Extract<ClientMessage, { requestId: string }>) => Promise<RequestResult>
  // The overflow menu button (ticket 17).
  menu?: ReactNode
}) {
  const isInsider = round.role === 'insider'
  const isOwner = view.players.find((p) => p.id === view.you)?.isOwner ?? false
  // Participants who left keep their row, labelled, so the player order stays whole (ticket 19).
  const byId = new Map<string, { handle: string; icon: string }>(
    [...round.left, ...view.players].map((p) => [p.id, p]),
  )
  const hasLeft = (id: string) => round.left.some((p) => p.id === id)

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

  // Confirming (ticket 12). The choice shows as locked only once the server has accepted it:
  // its snapshot, which arrives before the reply, sets round.confirmed.
  const locked = round.confirmed
  const [confirming, setConfirming] = useState(false)
  const [confirmError, setConfirmError] = useState(false)
  const choiceLabel = isInsider
    ? selectedPlayerId && byId.get(selectedPlayerId)?.handle
    : selectedItemIndex !== null && round.items[selectedItemIndex]
  const confirm = () => {
    if (confirming || !choiceLabel) return
    setConfirming(true)
    setConfirmError(false)
    // The confirmation names the choice the button shows, so a tap still in flight can't
    // change what is confirmed.
    void request({
      type: 'confirmChoice',
      requestId: crypto.randomUUID(),
      round: round.number,
      ...(isInsider ? { playerId: selectedPlayerId! } : { index: selectedItemIndex! }),
    }).then((result) => {
      setConfirming(false)
      if (!result.ok) setConfirmError(true)
    })
  }
  const confirmText = isInsider ? 'Confirm vote' : 'Confirm guess'
  // The state class for a row in the list the player chooses from.
  const choiceState = (selected: boolean) =>
    locked ? (selected ? 'is-confirmed' : 'is-locked') : selected ? 'is-selected' : ''
  const choiceBadge = (selected: boolean) => (selected ? (locked ? 'Confirmed' : 'Selected') : '')

  return (
    <main className="screen round-screen">
      <header className="status-bar">
        <span className="phase-pill type-kicker">
          Round {round.number} / {phaseLabel(view.phase)}
        </span>
        {/* No session code during a round: the owner opens it from the menu (feedback ticket 05). */}
        <span className="status-actions">{menu}</span>
      </header>

      <section className="role-text">
        <p className="type-heading">{ROLE_TEXT[round.role].title}</p>
        <p className="type-body hint">{ROLE_TEXT[round.role].aim}</p>
      </section>

      {/* No heading or guidance for the items: the role subtitle above says what to do
          (feedback ticket 03). Both roles lose the same lines, so role parity holds. */}
      <ChoiceSection id="items" label="Items" selectable={!isInsider}>
        {round.items.map((item, index) => {
          const isTarget = round.targetIndex === index
          const selected = selectedItemIndex === index
          return (
            <ChoiceRow
              key={index}
              name="round-item"
              selectable={!isInsider}
              disabled={locked}
              checked={selected}
              onChoose={() => chooseItem(index)}
              state={isTarget ? 'is-target' : isInsider ? '' : choiceState(selected)}
              label={<span className="choice-label type-item">{item}</span>}
              badge={isTarget ? 'Target' : isInsider ? '' : choiceBadge(selected)}
            />
          )
        })}
      </ChoiceSection>

      <ChoiceSection
        id="player-order"
        heading="Player order"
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
              disabled={isMe || locked}
              checked={selected}
              onChoose={() => chooseSuspect(id)}
              state={
                isInsider && (selected || locked) ? choiceState(selected) : isMe ? 'is-me' : ''
              }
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
                    {hasLeft(id) && ' (left)'}
                  </span>
                </>
              }
              badge={selected ? choiceBadge(selected) : isMe ? ordinal(index + 1) : ''}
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
        ) : view.phase === 'voting' && locked ? (
          // No names: only how many have confirmed (Scenarios 21–23).
          <p className="type-body hint">
            Confirmed / waiting...
            <span className="confirm-count">
              {round.confirmedCount ?? 0} of {round.speakingOrder.length} confirmed
            </span>
          </p>
        ) : view.phase === 'voting' ? (
          <>
            {confirmError && (
              <p className="type-body error" role="alert">
                {CONFIRM_FAILED}
              </p>
            )}
            <button className="btn-primary" disabled={!choiceLabel || confirming} onClick={confirm}>
              {choiceLabel ? `${confirmText}: ${choiceLabel}` : confirmText}
            </button>
          </>
        ) : (
          <p className="type-body hint">Waiting for clues to finish</p>
        )}
      </footer>
    </main>
  )
}

// A list that is a group of options only when the player can choose from it (Scenario 32). With
// a heading, it also has a guidance line, kept even when empty. Without one, `label` names the
// group for screen readers.
function ChoiceSection({
  id,
  selectable,
  children,
  ...text
}: {
  id: string
  selectable: boolean
  children: ReactNode
} & ({ heading: string; guidance: string } | { label: string })) {
  return (
    <section className="choice-section">
      {'heading' in text && (
        <>
          <h2 id={`${id}-heading`} className="type-kicker">
            {text.heading}
          </h2>
          <p className="choice-guidance type-body hint">{text.guidance}</p>
        </>
      )}
      <div
        role={selectable ? 'radiogroup' : undefined}
        aria-labelledby={selectable && 'heading' in text ? `${id}-heading` : undefined}
        aria-label={selectable && 'label' in text ? text.label : undefined}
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
