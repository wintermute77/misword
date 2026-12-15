import type { SessionView } from '../shared/protocol.ts'
import type { RoundView } from '../shared/protocol.ts'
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
