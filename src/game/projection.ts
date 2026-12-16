import type { SessionView } from '../shared/protocol.ts'
import type { FinalView, ResultView, RoundView } from '../shared/protocol.ts'
import { availableActions } from './actions.ts'
import { leaderboardFor } from './leaderboard.ts'
import { roundPoints, scoreRound } from './scoring.ts'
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
    leaderboard:
      state.phase === 'interRound' || state.phase === 'ended' ? leaderboardFor(state) : null,
    final: finalFor(state),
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
    actions: availableActions(state, viewerId),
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
    left: state.players
      .filter((p) => p.membership === 'departed' && round.participants.includes(p.id))
      .map((p) => ({ id: p.id, handle: p.handle, icon: p.icon })),
  }
}

// The reveal (ticket 13). Once voting has closed, every participant gets the same result. A round
// voided before its results were shown keeps its secrets: no target, guesser, guess or vote, for
// anyone (ticket 13, Scenarios 16 and 25; ticket 18, Scenario 13). A result voided afterwards
// keeps them, with every player's points at 0 (ticket 18, Scenario 15).
function resultFor(state: SessionState, viewerId: string): ResultView | null {
  const round = state.round
  if (state.phase !== 'interRound' || !round) return null
  // Only the round's participants see its results; everyone else gets the leaderboard alone
  // (ticket 15, Scenario 16).
  if (!round.participants.includes(viewerId)) return null
  const score = scoreRound(round)
  const points = roundPoints(round)
  const voidedBy: ResultView['voidedBy'] = round.voided?.by ?? (score.voided ? 'votes' : null)
  const secret = voidedBy !== null && round.voided?.in !== 'interRound'
  // Highest points first; ties keep the speaking order.
  const rows = round.speakingOrder
    .map((playerId) => ({
      playerId,
      points: points[playerId] ?? 0,
      votedFor: secret ? null : (score.votes[playerId] ?? null),
    }))
    .sort((a, b) => b.points - a.points)
  const base = { number: round.number, voided: voidedBy !== null, voidedBy, rows }
  if (secret) {
    return {
      ...base,
      items: null,
      targetIndex: null,
      guesserId: null,
      guess: null,
      correctVotes: null,
      incorrectVotes: null,
    }
  }
  return {
    ...base,
    items: round.items,
    targetIndex: round.targetIndex,
    guesserId: round.guesserId,
    guess: score.guess,
    correctVotes: score.correctVotes,
    incorrectVotes: score.incorrectVotes,
  }
}

// The session complete screen (ticket 20, WF-10): every player on the highest total wins, in
// leaderboard order, which is alphabetical among ties. No winner when no round was scored.
function finalFor(state: SessionState): FinalView | null {
  if (state.phase !== 'ended') return null
  const top = Math.max(...state.players.map((p) => p.score))
  const winnerIds =
    state.roundsScored > 0
      ? leaderboardFor(state)
          .filter((e) => e.total === top)
          .map((e) => e.playerId)
      : []
  return { winnerIds, roundsScored: state.roundsScored }
}
