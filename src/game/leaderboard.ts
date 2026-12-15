import type { LeaderboardEntry } from '../shared/protocol.ts'
import { scoreRound } from './scoring.ts'
import type { SessionState } from './session.ts'

// Ticket 14: the leaderboard between rounds. Every player in the session, departed players
// included, highest total first. Tied players share a rank (competition ranking: 1, 1, 3) and
// are listed alphabetically by handle. The round change is each player's points for the latest
// round: 0 when it was voided, and 0 for anyone who didn't take part.
export function leaderboardFor(state: SessionState): LeaderboardEntry[] {
  const points = state.round ? scoreRound(state.round).points : {}
  const sorted = [...state.players].sort(
    (a, b) => b.score - a.score || a.handle.localeCompare(b.handle, 'en', { sensitivity: 'base' }),
  )
  return sorted.map((p) => ({
    playerId: p.id,
    handle: p.handle,
    rank: sorted.findIndex((q) => q.score === p.score) + 1,
    roundChange: points[p.id] ?? 0,
    total: p.score,
    departed: p.membership === 'departed',
  }))
}
