import type { SessionPhase, SessionView } from '../shared/protocol.ts'

// Snapshots can arrive out of order around a reconnect. Keep the newest one.
export function applySnapshot(current: SessionView | null, incoming: SessionView): SessionView {
  if (
    current &&
    current.sessionId === incoming.sessionId &&
    incoming.revision <= current.revision
  ) {
    return current
  }
  return incoming
}

const PHASE_LABELS: Record<SessionPhase, string> = {
  lobby: 'Lobby',
  countdown: 'Countdown',
  clues: 'Clues',
  voting: 'Voting',
  interRound: 'Results',
  ended: 'Session complete',
}

export const phaseLabel = (phase: SessionPhase) => PHASE_LABELS[phase]
