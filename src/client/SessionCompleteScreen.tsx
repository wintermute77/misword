import type { FinalView, LeaderboardEntry, SessionView } from '../shared/protocol.ts'
import { Leaderboard } from './Leaderboard.tsx'
import { navigate } from './routing.ts'
import { NO_ROUNDS_TEXT, scoreLine, winnersLine } from './final-text.ts'

// WF-10, the session complete screen (ticket 20). It offers no start, next round or invitation
// controls; Return home only navigates, so the final results can't change (Scenarios 9 and 18).
export function SessionCompleteScreen({
  view,
  final,
  leaderboard,
}: {
  view: SessionView
  final: FinalView
  leaderboard: LeaderboardEntry[]
}) {
  const winners = leaderboard.filter((e) => final.winnerIds.includes(e.playerId))
  return (
    <main className="screen session-complete">
      <header className="status-bar">
        <span className="type-body">Misword / {view.code}</span>
      </header>
      <h1 className="type-heading">Session complete</h1>
      {winners.length > 0 ? (
        <section className="final-summary">
          <p className="type-heading">{winnersLine(winners.map((w) => w.handle))}</p>
          <p className="type-body">{scoreLine(winners[0]!.total, final.roundsScored)}</p>
        </section>
      ) : (
        <p className="type-body">{NO_ROUNDS_TEXT}</p>
      )}
      <Leaderboard entries={leaderboard} you={view.you} final />
      <footer className="lobby-footer">
        <button className="btn-primary" onClick={() => navigate('/')}>
          Return home
        </button>
      </footer>
    </main>
  )
}
