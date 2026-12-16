import type { PlayerView, SessionView } from '../shared/protocol.ts'

// Who the session owner can hand ownership to: connected active players other than themselves.
// The server checks the same rule (ticket 19, Scenario 11).
export const transferCandidates = (view: SessionView): PlayerView[] =>
  view.players.filter((p) => !p.isOwner && p.membership === 'active' && p.connected)
