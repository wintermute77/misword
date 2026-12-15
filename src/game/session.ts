import type { SessionPhase } from '../shared/protocol.ts'

// Authoritative session state. It lives only on the server; clients receive projections of it.
// Credentials are deliberately not part of this state, so no projection can include them.

export interface Player {
  id: string
  handle: string
  icon: string
  score: number
  joinedAt: number
}

export interface Connection {
  connectionId: string
  playerId: string
}

export interface SessionState {
  sessionId: string
  code: string
  phase: SessionPhase
  revision: number
  ownerId: string
  // In the order the players joined.
  players: Player[]
  // Open sockets. A player can have several, for example two browser tabs.
  connections: Connection[]
}

export interface NewPlayer {
  id: string
  handle: string
  icon: string
}

export function createSession(input: {
  sessionId: string
  code: string
  owner: NewPlayer
  now: number
}): SessionState {
  return {
    sessionId: input.sessionId,
    code: input.code,
    phase: 'lobby',
    revision: 0,
    ownerId: input.owner.id,
    players: [{ ...input.owner, score: 0, joinedAt: input.now }],
    connections: [],
  }
}

export function connect(state: SessionState, connection: Connection): SessionState {
  const known = state.players.some((p) => p.id === connection.playerId)
  const duplicate = state.connections.some((c) => c.connectionId === connection.connectionId)
  if (!known || duplicate) return state
  return {
    ...state,
    revision: state.revision + 1,
    connections: [...state.connections, connection],
  }
}

export function disconnect(state: SessionState, connectionId: string): SessionState {
  if (!state.connections.some((c) => c.connectionId === connectionId)) return state
  return {
    ...state,
    revision: state.revision + 1,
    connections: state.connections.filter((c) => c.connectionId !== connectionId),
  }
}

export const isConnected = (state: SessionState, playerId: string) =>
  state.connections.some((c) => c.playerId === playerId)
