import type { SessionView } from '../shared/protocol.ts'
import type { ResultView, RoundView } from '../shared/protocol.ts'
import { offeredActions } from './actions.ts'
import { leaderboardFor } from './leaderboard.ts'
import { scoreRound } from './scoring.ts'
import { isConnected, isParticipant, type SessionState } from './session.ts'

// Builds the view of the session that one player is allowed to see.
// Every message the server sends must go through this function: it is where the privacy
// rules (target item, guesser identity, votes) will be enforced from ticket 10 onwards.
export function projectFor(state: SessionState, viewerId: string): SessionView {
  return {
    sessionId: state.sessionId,
    code: state.code,
    phase: state.phase,
    revision: state.revision,
    you: viewerId,
    roundNumber: state.roundNumber,
    inRound: isParticipant(state, viewerId),
    round: roundFor(state, viewerId),
    result: resultFor(state, viewerId),
    leaderboard: state.phase === 'interRound' ? leaderboardFor(state) : null,
    countdownEndsAt: state.countdownEndsAt,
    // Departed players leave the lobby list (ticket 05, Scenario 1). They stay in the state for
    // the leaderboard and history.
    players: state.players
      .filter((p) => p.membership !== 'departed')
      .map((p) => ({
        id: p.id,
        membership: p.membership,
        handle: p.handle,
        icon: p.icon,
        score: p.score,
        isOwner: p.id === state.ownerId,
        connected: isConnected(state, p.id),
      })),
    actions: offeredActions(state, viewerId),
  }
}

// The round information a participant's role allows (ticket 10, Scenario 8). Nothing during the
// countdown, and nothing for players who are not taking part. Insiders get the target; the
// guesser does not. No one learns who the guesser is, or anyone else's role.
function roundFor(state: SessionState, viewerId: string): RoundView | null {
  const round = state.round
  if (!round || !isParticipant(state, viewerId)) return null
  if (state.phase !== 'clues' && state.phase !== 'voting') return null
  const isGuesser = round.guesserId === viewerId
  return {
    number: round.number,
    items: [...round.items],
    speakingOrder: [...round.speakingOrder],
    role: isGuesser ? 'guesser' : 'insider',
    targetIndex: isGuesser ? null : round.targetIndex,
    // Only the viewer's own choice (Scenario 9). Both fields are always present, so the payload
    // has the same shape for both roles.
    selectedPlayerId: isGuesser ? null : (round.suspects[viewerId] ?? null),
    selectedItemIndex: isGuesser ? round.guess : null,
    // Whether the viewer has confirmed, and, only once they have, how many have (ticket 12).
    // Never who.
    confirmed: round.confirmed.includes(viewerId),
    confirmedCount: round.confirmed.includes(viewerId) ? round.confirmed.length : null,
  }
}

// The reveal (ticket 13). Once voting has closed, every participant gets the same result. A voided round keeps its secrets: no target,
// guesser, guess or vote, for anyone (Scenarios 16 and 25).
function resultFor(state: SessionState, viewerId: string): ResultView | null {
  const round = state.round
  if (state.phase !== 'interRound' || !round) return null
  // Only the round's participants see its results; everyone else gets the leaderboard alone
  // (ticket 15, Scenario 16).
  if (!round.participants.includes(viewerId)) return null
  const score = scoreRound(round)
  // Highest points first; ties keep the speaking order.
  const rows = round.speakingOrder
    .map((playerId) => ({
      playerId,
      points: score.points[playerId] ?? 0,
      votedFor: score.voided ? null : (score.votes[playerId] ?? null),
    }))
    .sort((a, b) => b.points - a.points)
  if (score.voided) {
    return {
      number: round.number,
      voided: true,
      items: null,
      targetIndex: null,
      guesserId: null,
      guess: null,
      correctVotes: null,
      incorrectVotes: null,
      rows,
    }
  }
  return {
    number: round.number,
    voided: false,
    items: round.items,
    targetIndex: round.targetIndex,
    guesserId: round.guesserId,
    guess: score.guess,
    correctVotes: score.correctVotes,
    incorrectVotes: score.incorrectVotes,
    rows,
  }
}
