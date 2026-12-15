import { z } from 'zod'

// Messages between the client and the server.
// The server only ever sends projections (per-player views), never raw state (ADR 7).

export const SessionPhase = z.enum(['lobby', 'countdown', 'clues', 'voting', 'interRound', 'ended'])
export type SessionPhase = z.infer<typeof SessionPhase>

export const SessionCode = z.string().regex(/^\d{4}$/)

export const PlayerView = z.object({
  id: z.string(),
  handle: z.string(),
  icon: z.string(),
  score: z.number().int(),
  isOwner: z.boolean(),
  connected: z.boolean(),
})
export type PlayerView = z.infer<typeof PlayerView>

export const SessionView = z.object({
  sessionId: z.string(),
  code: SessionCode,
  phase: SessionPhase,
  // Increases with every change on the server. Clients ignore snapshots older than the one they hold.
  revision: z.number().int().nonnegative(),
  // The viewer's own player ID.
  you: z.string(),
  // In the order the players joined.
  players: z.array(PlayerView),
})
export type SessionView = z.infer<typeof SessionView>

export const ServerMessage = z.discriminatedUnion('type', [
  z.object({ type: z.literal('snapshot'), view: SessionView }),
])
export type ServerMessage = z.infer<typeof ServerMessage>

// The first message on every socket proves which player it belongs to (ADR 9).
export const ClientMessage = z.discriminatedUnion('type', [
  z.object({ type: z.literal('hello'), credential: z.string().min(1).max(200) }),
])
export type ClientMessage = z.infer<typeof ClientMessage>

// Close code sent when a socket's credential is not valid for the session.
export const CLOSE_INVALID_CREDENTIAL = 4401

// Keep-alive. The Durable Object answers with an auto-response, so a ping never wakes it.
export const PING = 'ping'
export const PONG = 'pong'

// POST /api/sessions. The device sends a random requestId per Start, so a repeated
// request returns the same session instead of creating another.
export const CreateSessionRequest = z.object({ requestId: z.uuid() })
export type CreateSessionRequest = z.infer<typeof CreateSessionRequest>

export const CreateSessionResponse = z.object({
  sessionId: z.string(),
  code: SessionCode,
  playerId: z.string(),
  credential: z.string(),
  url: z.string(),
})
export type CreateSessionResponse = z.infer<typeof CreateSessionResponse>

export const sessionPath = (sessionId: string) => `/s/${encodeURIComponent(sessionId)}`

export const sessionSocketPath = (sessionId: string) =>
  `/api/sessions/${encodeURIComponent(sessionId)}/ws`
