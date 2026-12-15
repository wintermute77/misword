import { z } from 'zod'

// Messages between the client and the Session Durable Object.
// The server only ever sends projections (per-player views), never raw state (ADR 7).

export const SessionPhase = z.enum(['lobby', 'countdown', 'clues', 'voting', 'interRound', 'ended'])
export type SessionPhase = z.infer<typeof SessionPhase>

export const ConnectionView = z.object({
  id: z.string(),
  you: z.boolean(),
})
export type ConnectionView = z.infer<typeof ConnectionView>

export const SessionView = z.object({
  sessionId: z.string(),
  phase: SessionPhase,
  // Increases with every change on the server. Clients ignore snapshots older than the one they hold.
  revision: z.number().int().nonnegative(),
  connections: z.array(ConnectionView),
})
export type SessionView = z.infer<typeof SessionView>

export const ServerMessage = z.discriminatedUnion('type', [
  z.object({ type: z.literal('snapshot'), view: SessionView }),
])
export type ServerMessage = z.infer<typeof ServerMessage>

// Keep-alive. The Durable Object answers with an auto-response, so a ping never wakes it.
export const PING = 'ping'
export const PONG = 'pong'

export const sessionSocketPath = (sessionId: string) =>
  `/api/sessions/${encodeURIComponent(sessionId)}/ws`
