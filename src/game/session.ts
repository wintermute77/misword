import type { SessionPhase } from '../shared/protocol.ts'

// Authoritative session state. It lives only on the server; clients receive projections of it.
export interface SessionState {
  sessionId: string
  phase: SessionPhase
  revision: number
  // Connection IDs in the order they connected.
  connections: string[]
}

export function createSession(sessionId: string): SessionState {
  return { sessionId, phase: 'lobby', revision: 0, connections: [] }
}

export function connect(state: SessionState, connectionId: string): SessionState {
  if (state.connections.includes(connectionId)) return state
  return {
    ...state,
    revision: state.revision + 1,
    connections: [...state.connections, connectionId],
  }
}

export function disconnect(state: SessionState, connectionId: string): SessionState {
  if (!state.connections.includes(connectionId)) return state
  return {
    ...state,
    revision: state.revision + 1,
    connections: state.connections.filter((id) => id !== connectionId),
  }
}
