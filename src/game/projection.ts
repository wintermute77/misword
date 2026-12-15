import type { SessionView } from '../shared/protocol.ts'
import type { SessionState } from './session.ts'

// Builds the view of the session that one viewer is allowed to see.
// Every message the server sends must go through this function: it is where the privacy
// rules (target item, guesser identity, votes) will be enforced from ticket 10 onwards.
export function projectFor(state: SessionState, viewerId: string): SessionView {
  return {
    sessionId: state.sessionId,
    phase: state.phase,
    revision: state.revision,
    connections: state.connections.map((id) => ({ id, you: id === viewerId })),
  }
}
