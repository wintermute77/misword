import type { RoundView, SessionView } from '../shared/protocol.ts'
import { animalName } from '../game/identity.ts'
import { phaseLabel } from './snapshot.ts'

// A plain holding screen for the clue phase until ticket 11 builds the clue screens (WF-06A,
// WF-06B). It shows only what every participant shares, so it is identical for insiders and the
// guesser: no role, no target, no item highlighting.
export function RoundHoldingScreen({ view, round }: { view: SessionView; round: RoundView }) {
  const byId = new Map(view.players.map((p) => [p.id, p]))
  return (
    <main className="screen">
      <header className="status-bar">
        <span className="phase-pill type-kicker">{phaseLabel(view.phase)}</span>
        <span className="type-body connection">{view.code}</span>
      </header>
      <h1 className="type-heading">Round {round.number}</h1>
      <section aria-labelledby="speaking-order-heading">
        <h2 id="speaking-order-heading" className="type-kicker">
          Speaking order
        </h2>
        <ol className="player-list">
          {round.speakingOrder.map((id) => {
            const player = byId.get(id)
            return (
              <li key={id} className="player-row type-body">
                <span
                  className="player-icon"
                  role="img"
                  aria-label={animalName(player?.icon ?? '')}
                >
                  {player?.icon}
                </span>
                <span className="player-handle">
                  {player?.handle}
                  {id === view.you && ' (you)'}
                </span>
              </li>
            )
          })}
        </ol>
      </section>
    </main>
  )
}
