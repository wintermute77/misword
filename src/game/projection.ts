import type { SessionView } from '../shared/protocol.ts'
import { isConnected, type SessionState } from './session.ts'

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
    players: state.players.map((p) => ({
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
