import type { LeaderboardEntry } from '../shared/protocol.ts'
import { formatPoints } from './reveal-text.ts'

// The leaderboard (ticket 14): rank, handle, the latest round's change and the total. Tied players
// share a rank, and players who left are labelled. The session complete screen (ticket 20) uses
// it without the round change.
export function Leaderboard({
  entries,
  you,
  onBack = null,
  final = false,
}: {
  entries: LeaderboardEntry[]
  you: string
  onBack?: (() => void) | null
  // The final leaderboard (ticket 20) shows rank, handle and total, with no round change.
  final?: boolean
}) {
  return (
    <section className="leaderboard">
      <h2 className="type-heading">{final ? 'Final leaderboard' : 'Leaderboard'}</h2>
      {onBack && (
        <button className="link-button type-body" onClick={onBack}>
          View round results
        </button>
      )}
      <ol className="leaderboard-list">
        {entries.map((entry) => (
          <li key={entry.playerId} className="leaderboard-row type-body">
            <span className="leaderboard-rank">{entry.rank}.</span>
            <span className="leaderboard-name">
              {entry.handle}
              {entry.playerId === you && ' (you)'}
              {entry.departed && <span className="hint"> (left)</span>}
            </span>
            {!final && (
              <span
                className="leaderboard-change"
                aria-label={`Round ${formatPoints(entry.roundChange)}`}
              >
                {formatPoints(entry.roundChange)}
              </span>
            )}
            <span className="leaderboard-total type-score" aria-label={`Total ${entry.total}`}>
              {entry.total}
            </span>
          </li>
        ))}
      </ol>
    </section>
  )
}
