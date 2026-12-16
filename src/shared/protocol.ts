import { z } from 'zod'

// Messages between the client and the server.
// The server only ever sends projections (per-player views), never raw state (ADR 7).

export const SessionPhase = z.enum(['lobby', 'countdown', 'clues', 'voting', 'interRound', 'ended'])
export type SessionPhase = z.infer<typeof SessionPhase>

// The overflow menu's actions, in the order the menu lists them (ticket 17).
export const MENU_ACTIONS = [
  'howToPlay',
  // Opens the session code for the session owner during a round (feedback ticket 05).
  'showJoinCode',
  'transferOwnership',
  'leaveSession',
  'endSession',
  'returnToLobby',
  'closeVotingEarly',
  'voidRound',
] as const
export const MenuAction = z.enum(MENU_ACTIONS)
export type MenuAction = z.infer<typeof MenuAction>

export const SessionCode = z.string().regex(/^\d{4}$/)

// Waiting players joined during a round and take part from the next one (ticket 04, Scenario 6).
// Departed players left the session; they keep their scores for the leaderboard (ticket 19).
export const Membership = z.enum(['active', 'waiting', 'departed'])
export type Membership = z.infer<typeof Membership>

export const PlayerView = z.object({
  id: z.string(),
  membership: Membership,
  handle: z.string(),
  icon: z.string(),
  score: z.number().int(),
  isOwner: z.boolean(),
  connected: z.boolean(),
})
export type PlayerView = z.infer<typeof PlayerView>

// A participant's view of the round in progress, as their role allows (ticket 10).
export const RoundView = z.object({
  number: z.number().int().positive(),
  // In the same order for every participant.
  items: z.array(z.string()),
  // Player IDs, in speaking order.
  speakingOrder: z.array(z.string()),
  role: z.enum(['insider', 'guesser']),
  // The target item's index for insiders; null for the guesser.
  targetIndex: z.number().int().nullable(),
  // The viewer's own provisional choice: a suspect for insiders, an item index for the guesser.
  selectedPlayerId: z.string().nullable(),
  selectedItemIndex: z.number().int().nullable(),
  // Whether the viewer has confirmed their choice (ticket 12).
  confirmed: z.boolean(),
  // How many participants have confirmed: only sent to a viewer who has confirmed.
  confirmedCount: z.number().int().nullable(),
  // Participants who have left the session, so their rows can still be labelled (ticket 19).
  left: z.array(z.object({ id: z.string(), handle: z.string(), icon: z.string() })),
})
export type RoundView = z.infer<typeof RoundView>

// The reveal after voting closes (ticket 13). A voided round has nulls for every secret.
export const ResultView = z.object({
  number: z.number().int().positive(),
  voided: z.boolean(),
  // Why: too few valid votes (ticket 13), the session owner (ticket 18), or a player leaving
  // (ticket 19). Null when scored.
  voidedBy: z.enum(['votes', 'owner', 'departure', 'disconnection']).nullable(),
  items: z.array(z.string()).nullable(),
  targetIndex: z.number().int().nullable(),
  guesserId: z.string().nullable(),
  // The guesser's confirmed item; null when they made no guess, or the round was voided.
  guess: z.number().int().nullable(),
  correctVotes: z.number().int().nullable(),
  incorrectVotes: z.number().int().nullable(),
  // Every participant, highest points first. votedFor is null for the guesser, for an insider
  // with no valid vote, and for everyone in a voided round.
  rows: z.array(
    z.object({ playerId: z.string(), votedFor: z.string().nullable(), points: z.number().int() }),
  ),
})
export type ResultView = z.infer<typeof ResultView>

// One leaderboard row between rounds (ticket 14).
export const LeaderboardEntry = z.object({
  playerId: z.string(),
  // Carried here because the players list leaves departed players out.
  handle: z.string(),
  // Shared by tied players: 1, 1, 3.
  rank: z.number().int().positive(),
  // Points for the latest round; 0 when it was voided or the player didn't take part.
  roundChange: z.number().int(),
  total: z.number().int(),
  departed: z.boolean(),
})
export type LeaderboardEntry = z.infer<typeof LeaderboardEntry>

// The session complete screen (ticket 20). winnerIds is empty when no round was scored.
export const FinalView = z.object({
  winnerIds: z.array(z.string()),
  roundsScored: z.number().int().nonnegative(),
})
export type FinalView = z.infer<typeof FinalView>

export const SessionView = z.object({
  sessionId: z.string(),
  code: SessionCode,
  phase: SessionPhase,
  // Increases with every change on the server. Clients ignore snapshots older than the one they hold.
  revision: z.number().int().nonnegative(),
  // The viewer's own player ID.
  you: z.string(),
  // 0 until the first round starts.
  roundNumber: z.number().int().nonnegative(),
  // Whether the viewer is taking part in the round in progress.
  inRound: z.boolean(),
  // Null unless the viewer takes part and the phase allows round information.
  round: RoundView.nullable(),
  // The last round's result, between rounds only.
  result: ResultView.nullable(),
  // Every player, ranked, between rounds and once the session has ended.
  leaderboard: z.array(LeaderboardEntry).nullable(),
  // Once the session has ended (ticket 20).
  final: FinalView.nullable(),
  // When the countdown ends, in server time (ms since the epoch). Null outside the countdown.
  countdownEndsAt: z.number().nullable(),
  // In the order the players joined.
  players: z.array(PlayerView),
  // The overflow menu's actions for the viewer, in menu order (ticket 17).
  actions: z.array(MenuAction),
})
export type SessionView = z.infer<typeof SessionView>

export const ServerMessage = z.discriminatedUnion('type', [
  // serverTime lets the client correct for its own clock when showing server deadlines.
  z.object({ type: z.literal('snapshot'), view: SessionView, serverTime: z.number() }),
  // An intent the server refused. A fresh snapshot follows, so clients need not show anything.
  // Replies to an intent that carries a requestId, so the sender can match them up.
  z.object({ type: z.literal('accepted'), requestId: z.string() }),
  z.object({
    type: z.literal('rejected'),
    intent: z.string(),
    reason: z.string(),
    requestId: z.string().optional(),
  }),
])
export type ServerMessage = z.infer<typeof ServerMessage>

// The first message on every socket proves which player it belongs to (ADR 9).
export const ClientMessage = z.discriminatedUnion('type', [
  z.object({ type: z.literal('hello'), credential: z.string().min(1).max(200) }),
  // Intents carry the revision they were based on, so stale and repeated requests are refused.
  z.object({
    type: z.literal('startRound'),
    expectedRevision: z.number().int().nonnegative(),
  }),
  // Provisional choices and ending the clue phase (ticket 11). They name the round, not a
  // revision, so other players' taps never make them stale.
  z.object({
    type: z.literal('chooseSuspect'),
    round: z.number().int().positive(),
    playerId: z.string().max(100),
  }),
  z.object({
    type: z.literal('chooseItem'),
    round: z.number().int().positive(),
    index: z.number().int(),
  }),
  z.object({ type: z.literal('endClues'), round: z.number().int().positive() }),
  // The player leaves the session (ticket 15; ticket 19 extends who may).
  // It names no revision: a repeat finds the player already departed (ticket 18).
  z.object({ type: z.literal('leaveSession') }),
  // The session owner's round actions (ticket 18). Like endClues they name the round, because
  // other players' private choices raise the revision without telling the session owner.
  z.object({ type: z.literal('closeVotingEarly'), round: z.number().int().positive() }),
  z.object({ type: z.literal('voidRound'), round: z.number().int().positive() }),
  // The session owner ends the session (ticket 20).
  z.object({
    type: z.literal('endSession'),
    expectedRevision: z.number().int().nonnegative(),
  }),
  // The session owner hands ownership to another player (ticket 19).
  z.object({
    type: z.literal('transferOwnership'),
    playerId: z.string().max(100),
    expectedRevision: z.number().int().nonnegative(),
  }),
  // The session owner returns everyone to the lobby between rounds (ticket 14).
  z.object({
    type: z.literal('returnToLobby'),
    expectedRevision: z.number().int().nonnegative(),
  }),
  // Confirms and locks a choice (ticket 12). It names the choice, so a tap still in flight can't
  // change what is confirmed: playerId for an insider's vote, index for the guesser's guess.
  z.object({
    type: z.literal('confirmChoice'),
    requestId: z.string().min(1).max(100),
    round: z.number().int().positive(),
    playerId: z.string().max(100).optional(),
    index: z.number().int().optional(),
  }),
  // A player changes their own handle and icon (ticket 06). It names no player: it always
  // applies to the socket's own player.
  z.object({
    type: z.literal('updateIdentity'),
    requestId: z.string().min(1).max(100),
    handle: z.string().max(200),
    icon: z.string().max(20),
  }),
])
export type ClientMessage = z.infer<typeof ClientMessage>

// Close code sent when a socket's credential is not valid for the session.
export const CLOSE_INVALID_CREDENTIAL = 4401
// Closes the sockets of a player who has left the session (ticket 15).
export const CLOSE_LEFT = 4001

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

// Every entry into a session (create or join) returns the player's credential.
export const JoinSessionResponse = CreateSessionResponse
export type JoinSessionResponse = CreateSessionResponse

// POST /api/sessions/:id/join. Same idempotency rule as creating a session.
export const JoinSessionRequest = z.object({ requestId: z.uuid() })

// POST /api/sessions/resolve turns a session code into a session ID. It creates no membership.
export const ResolveCodeResponse = z.object({ sessionId: z.string() })

// Error bodies from the API: { error: <code> }.
export const ApiError = z.object({ error: z.string() })

export const sessionPath = (sessionId: string) => `/s/${encodeURIComponent(sessionId)}`

export const sessionSocketPath = (sessionId: string) =>
  `/api/sessions/${encodeURIComponent(sessionId)}/ws`
