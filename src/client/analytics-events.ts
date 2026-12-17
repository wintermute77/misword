import type { PlayerView, SessionView } from '../shared/protocol.ts'
import type { AnalyticsEvent } from './analytics.ts'

// Game events come from snapshots, so only changes the server confirmed are counted: a rejected
// or retried intent never shows up (plan 19). Every client sees the same changes, so only the
// session owner's client reports round and session events, and each game counts once.
// A client that was disconnected when a change happened has no previous snapshot to compare,
// so it reports nothing for that change.
export function snapshotEvents(prev: SessionView | null, next: SessionView): AnalyticsEvent[] {
  if (!prev || prev.sessionId !== next.sessionId) return []
  const events: AnalyticsEvent[] = []
  const owner = next.players.find((p) => p.isOwner)

  // The new owner's client reports the transfer, because the old owner may have gone.
  const previousOwner = prev.players.find((p) => p.isOwner)
  if (owner && previousOwner && owner.id !== previousOwner.id && owner.id === next.you) {
    events.push({ event: 'ownership_transfer', trigger: transferTrigger(previousOwner, next) })
  }

  if (owner?.id !== next.you) return events
  const playerCount = activeCount(next)

  if (next.roundNumber > prev.roundNumber) {
    events.push({ event: 'round_start', round_number: next.roundNumber, player_count: playerCount })
  }

  const result = next.result
  if (result && result.number !== prev.result?.number) {
    if (result.voided) {
      events.push({
        event: 'round_void',
        round_number: result.number,
        reason: result.voidedBy ?? 'unknown',
      })
    } else {
      events.push({
        event: 'round_complete',
        round_number: result.number,
        player_count: result.rows.length,
        correct_votes: result.correctVotes ?? 0,
        incorrect_votes: result.incorrectVotes ?? 0,
        target_found: result.guess !== null && result.guess === result.targetIndex,
      })
    }
  }

  if (next.phase === 'ended' && prev.phase !== 'ended') {
    events.push({
      event: 'session_end',
      rounds_scored: next.final?.roundsScored ?? 0,
      player_count: playerCount,
    })
  }
  return events
}

const activeCount = (view: SessionView) =>
  view.players.filter((p) => p.membership !== 'departed').length

// Whether the old owner handed ownership over themselves, or the server moved it because they
// left or stayed disconnected past the 60-second grace period (ticket 19).
function transferTrigger(previousOwner: PlayerView, next: SessionView): 'manual' | 'automatic' {
  const now = next.players.find((p) => p.id === previousOwner.id)
  // Gone from the list: they left. Still here but disconnected: the grace period ran out.
  return now?.connected ? 'manual' : 'automatic'
}
