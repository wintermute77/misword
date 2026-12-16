import type { Membership, SessionPhase } from '../shared/protocol.ts'
import { actionRefusal, type ActionRefusal } from './actions.ts'
import { checkIdentity, type Identity, type IdentityRefusal } from './identity.ts'
import { chooseItemSet, markRevealed, type ItemSet } from './items.ts'
import { chooseGuesser, recordCompletedRound, recordVoidedRound } from './guesser.ts'
import { scoreRound } from './scoring.ts'
import { setUpRound, type Round, type RoundVoid } from './round.ts'

// Authoritative session state. It lives only on the server; clients receive projections of it.
// Credentials are deliberately not part of this state, so no projection can include them.

export const MAX_PLAYERS = 12
// The fewest connected players who can start a round (ticket 05).
export const MIN_PLAYERS = 3
// How long the countdown before each round lasts. The server holds the deadline (UI spec §5).
export const COUNTDOWN_MS = 3000

// A player who joins in these phases waits for the next round (ticket 04, Scenario 6).
export const ROUND_PHASES: readonly SessionPhase[] = ['countdown', 'clues', 'voting']
// A round can be started from these phases.
const STARTABLE_PHASES: readonly SessionPhase[] = ['lobby', 'interRound']

export interface Player {
  id: string
  handle: string
  icon: string
  score: number
  joinedAt: number
  // Completed, non-voided rounds as the guesser (ticket 09). Server only.
  guesserCount: number
  membership: Membership
  // When the player's last socket closed, or null while they are connected (tickets 19 and 21).
  awaySince: number | null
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
  // 0 until the first round starts.
  roundNumber: number
  // When the countdown ends, in server time (ms since the epoch). Null outside the countdown.
  countdownEndsAt: number | null
  // The current or most recent round. Server only: never copied into a projection as a whole.
  round: Round | null
  // IDs of the item sets revealed in this session (ticket 08).
  usedItemSetIds: string[]
  // Insiders who voted for the wrong player in the immediately preceding completed round, so get
  // the voting modifier when the next guesser is chosen (ticket 09). Server only.
  boostedPlayerIds: string[]
  // Rounds scored and not voided since (ticket 20).
  roundsScored: number
  // The last change, and when the session ended: they decide when it expires (ticket 21).
  lastActivityAt: number
  endedAt: number | null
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
    players: [
      {
        ...input.owner,
        score: 0,
        joinedAt: input.now,
        membership: 'active',
        guesserCount: 0,
        awaySince: null,
      },
    ],
    connections: [],
    roundNumber: 0,
    countdownEndsAt: null,
    round: null,
    usedItemSetIds: [],
    boostedPlayerIds: [],
    roundsScored: 0,
    lastActivityAt: input.now,
    endedAt: null,
  }
}

export type AddPlayerResult =
  { ok: true; state: SessionState } | { ok: false; reason: 'ended' | 'full' }

export function addPlayer(state: SessionState, player: NewPlayer, now: number): AddPlayerResult {
  if (state.phase === 'ended') return { ok: false, reason: 'ended' }
  if (state.players.length >= MAX_PLAYERS) return { ok: false, reason: 'full' }
  const membership: Membership = ROUND_PHASES.includes(state.phase) ? 'waiting' : 'active'
  return {
    ok: true,
    state: {
      ...state,
      revision: state.revision + 1,
      players: [
        ...state.players,
        { ...player, score: 0, joinedAt: now, membership, guesserCount: 0, awaySince: null },
      ],
    },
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
    players: state.players.map((p) =>
      p.id === connection.playerId ? { ...p, awaySince: null } : p,
    ),
  }
}

// A player's away time starts when their last socket closes (tickets 19 and 21).
export function disconnect(state: SessionState, connectionId: string, now: number): SessionState {
  const closing = state.connections.find((c) => c.connectionId === connectionId)
  if (!closing) return state
  const connections = state.connections.filter((c) => c.connectionId !== connectionId)
  const gone = !connections.some((c) => c.playerId === closing.playerId)
  return {
    ...state,
    revision: state.revision + 1,
    connections,
    players: state.players.map((p) =>
      p.id === closing.playerId && gone ? { ...p, awaySince: p.awaySince ?? now } : p,
    ),
  }
}

export const isConnected = (state: SessionState, playerId: string) =>
  state.connections.some((c) => c.playerId === playerId)

// Whether a player counts towards starting a round: connected, whether active or waiting, and
// not departed (ticket 05, Scenarios 4 and 5). The client uses this too, on its own view of the
// players, to enable Start game.
export const countsTowardsStart = (player: { membership: Membership; connected: boolean }) =>
  player.connected && player.membership !== 'departed'

export const eligiblePlayers = (state: SessionState) =>
  state.players.filter((p) =>
    countsTowardsStart({ membership: p.membership, connected: isConnected(state, p.id) }),
  )

export type StartRefusal = 'stale' | 'wrong-phase' | 'not-owner' | 'not-enough-players'
export type StartResult = { ok: true; state: SessionState } | { ok: false; reason: StartRefusal }

// The session owner starts a round (ticket 05). The request names the revision it was based on,
// so a repeated tap is refused as stale and only one round starts. The round's participants
// are fixed now and its content set up (ticket 08). Ticket 10 adds the move to clues when the
// countdown ends.
export function startRound(
  state: SessionState,
  request: { playerId: string; expectedRevision: number },
  now: number,
  setup: { bank: readonly ItemSet[]; random: () => number },
): StartResult {
  if (request.expectedRevision !== state.revision) return { ok: false, reason: 'stale' }
  if (!STARTABLE_PHASES.includes(state.phase)) return { ok: false, reason: 'wrong-phase' }
  if (request.playerId !== state.ownerId) return { ok: false, reason: 'not-owner' }
  if (eligiblePlayers(state).length < MIN_PLAYERS) {
    return { ok: false, reason: 'not-enough-players' }
  }
  const participants = eligiblePlayers(state).map((p) => p.id)
  const { itemSet, exhausted } = chooseItemSet(
    setup.bank,
    state.usedItemSetIds,
    // A round voided during its countdown never showed its set, so the set isn't skipped as the
    // previous one (ticket 18, Scenario 6).
    state.round && state.round.voided?.in !== 'countdown' ? state.round.itemSetId : null,
    setup.random,
  )
  const roundNumber = state.roundNumber + 1
  return {
    ok: true,
    state: {
      ...state,
      phase: 'countdown',
      revision: state.revision + 1,
      roundNumber,
      countdownEndsAt: now + COUNTDOWN_MS,
      // Waiting players taking part become active at the round boundary (UI spec §5).
      players: state.players.map((p) =>
        p.membership === 'waiting' && participants.includes(p.id)
          ? { ...p, membership: 'active' }
          : p,
      ),
      round: setUpRound({
        number: roundNumber,
        participants,
        itemSet,
        // Each of these is a separate draw, so none can hint at another.
        random: { target: setup.random, order: setup.random },
        guesserId: chooseGuesser(participants, state, setup.random),
      }),
      // Once every set has been used, they all become available again (Scenario 6).
      usedItemSetIds: exhausted ? [] : state.usedItemSetIds,
    },
  }
}

// A player changes their own handle and icon (ticket 06).
export function updateIdentity(
  state: SessionState,
  playerId: string,
  request: Identity,
): { ok: true; state: SessionState } | { ok: false; reason: IdentityRefusal } {
  const checked = checkIdentity(state, playerId, request, isParticipant(state, playerId))
  if (!checked.ok) return checked
  return {
    ok: true,
    state: {
      ...state,
      revision: state.revision + 1,
      players: state.players.map((p) => (p.id === playerId ? { ...p, ...checked.identity } : p)),
    },
  }
}

// Whether a player is taking part in the round in progress (ticket 10).
export const isParticipant = (state: SessionState, playerId: string) =>
  ROUND_PHASES.includes(state.phase) && (state.round?.participants.includes(playerId) ?? false)

// Ends the countdown at the server's deadline (ticket 10, Scenario 8): the round moves to the
// clue phase and its item set counts as revealed (ticket 08). Returns the same state when there
// is nothing to do, so running it twice, or early, changes nothing.
export function endCountdown(state: SessionState, now: number): SessionState {
  if (state.phase !== 'countdown' || !state.round || state.countdownEndsAt === null) return state
  if (now < state.countdownEndsAt) return state
  return {
    ...state,
    phase: 'clues',
    revision: state.revision + 1,
    countdownEndsAt: null,
    usedItemSetIds: markRevealed(state.usedItemSetIds, state.round.itemSetId),
  }
}

// The earliest pending deadline, for the Durable Object's single alarm (ADR 4). Later tickets
// add the owner-transfer grace period, the disconnection limit and session expiry.
export function nextDeadline(state: SessionState, now: number): number | null {
  const deadlines: number[] = []
  if (state.phase === 'countdown' && state.countdownEndsAt !== null) {
    deadlines.push(state.countdownEndsAt)
  }
  // The owner's grace period, only while someone else is here to take over (ticket 19).
  const someoneElse = state.connections.some((c) => c.playerId !== state.ownerId)
  const ownerAway = state.players.find((p) => p.id === state.ownerId)?.awaySince ?? null
  if (ownerAway !== null && someoneElse && state.phase !== 'ended') {
    deadlines.push(ownerAway + OWNER_GRACE_MS)
  }
  // When each round participant who is away counts as gone (ticket 21).
  if (state.round && ROUND_PHASES.includes(state.phase)) {
    for (const p of state.players) {
      if (state.round.participants.includes(p.id) && p.awaySince !== null)
        deadlines.push(p.awaySince + PERMANENT_DISCONNECT_MS)
    }
  }
  deadlines.push(expiresAt(state))
  // A deadline that has passed was acted on when the state was settled; any left changed nothing,
  // and scheduling them again would fire the alarm in a loop. The countdown always acts.
  const pending = deadlines.filter((d) => d > now || d === state.countdownEndsAt)
  return pending.length > 0 ? Math.min(...pending) : null
}

// How long a session lasts without changes, and after it ends (agreed defaults, ticket 21).
export const IDLE_RETENTION_MS = 24 * 60 * 60 * 1000
export const ENDED_RETENTION_MS = 60 * 60 * 1000

export const expiresAt = (state: SessionState) =>
  state.endedAt !== null
    ? state.endedAt + ENDED_RETENTION_MS
    : state.lastActivityAt + IDLE_RETENTION_MS

// Records a change at `now`, and when the session ended (ticket 21).
export const touch = (state: SessionState, now: number): SessionState => ({
  ...state,
  lastActivityAt: now,
  endedAt: state.phase === 'ended' ? (state.endedAt ?? now) : null,
})

// Choices are made in the clue phase and may change during voting until confirmed (ticket 12).
const CHOICE_PHASES: readonly SessionPhase[] = ['clues', 'voting']

export type ChoiceRefusal =
  | 'wrong-phase'
  | 'wrong-round'
  | 'not-in-round'
  | 'wrong-role'
  | 'self'
  | 'not-a-participant'
  | 'bad-index'
  | 'confirmed'
export type ChoiceResult = { ok: true; state: SessionState } | { ok: false; reason: ChoiceRefusal }

function choiceRound(state: SessionState, playerId: string, roundNumber: number) {
  if (!CHOICE_PHASES.includes(state.phase) || !state.round) return 'wrong-phase' as const
  if (state.round.number !== roundNumber) return 'wrong-round' as const
  if (!state.round.participants.includes(playerId)) return 'not-in-round' as const
  // A confirmed choice is locked (ticket 12, Scenario 6).
  if (state.round.confirmed.includes(playerId)) return 'confirmed' as const
  return state.round
}

// An insider's provisional suspect, replacing any earlier one (ticket 11, Scenarios 4 and 6).
export function chooseSuspect(
  state: SessionState,
  playerId: string,
  request: { round: number; playerId: string },
): ChoiceResult {
  const round = choiceRound(state, playerId, request.round)
  if (typeof round === 'string') return { ok: false, reason: round }
  if (round.guesserId === playerId) return { ok: false, reason: 'wrong-role' }
  if (request.playerId === playerId) return { ok: false, reason: 'self' }
  if (!round.participants.includes(request.playerId)) {
    return { ok: false, reason: 'not-a-participant' }
  }
  return {
    ok: true,
    state: {
      ...state,
      revision: state.revision + 1,
      round: { ...round, suspects: { ...round.suspects, [playerId]: request.playerId } },
    },
  }
}

// The guesser's provisional item, replacing any earlier one (ticket 11, Scenarios 5 and 7).
export function chooseItem(
  state: SessionState,
  playerId: string,
  request: { round: number; index: number },
): ChoiceResult {
  const round = choiceRound(state, playerId, request.round)
  if (typeof round === 'string') return { ok: false, reason: round }
  if (round.guesserId !== playerId) return { ok: false, reason: 'wrong-role' }
  if (
    !Number.isInteger(request.index) ||
    request.index < 0 ||
    request.index >= round.items.length
  ) {
    return { ok: false, reason: 'bad-index' }
  }
  return {
    ok: true,
    state: { ...state, revision: state.revision + 1, round: { ...round, guess: request.index } },
  }
}

// The session owner ends the clue phase; every choice is kept (ticket 11, Scenarios 10 and 11).
// A repeated request finds the phase already moved on.
export function endClues(
  state: SessionState,
  playerId: string,
  request: { round: number },
):
  | { ok: true; state: SessionState }
  | { ok: false; reason: 'not-owner' | 'wrong-phase' | 'wrong-round' } {
  if (playerId !== state.ownerId) return { ok: false, reason: 'not-owner' }
  if (state.phase !== 'clues' || !state.round) return { ok: false, reason: 'wrong-phase' }
  if (state.round.number !== request.round) return { ok: false, reason: 'wrong-round' }
  return { ok: true, state: { ...state, phase: 'voting', revision: state.revision + 1 } }
}

export type ConfirmRefusal = ChoiceRefusal | 'no-choice'
export type ConfirmResult =
  { ok: true; state: SessionState; changed: boolean } | { ok: false; reason: ConfirmRefusal }

// A player confirms the choice named in the request (ticket 12). It is checked like a tap, then
// recorded and locked in the same step. A repeat of the same confirmation changes nothing
// (Scenario 7). When the last participant confirms, voting closes in this same step, so it can
// only close once (Scenarios 9–11), and the round is scored in that step too, exactly once
// (ticket 13, Scenario 14).
export function confirmChoice(
  state: SessionState,
  playerId: string,
  request: { round: number; playerId?: string | undefined; index?: number | undefined },
): ConfirmResult {
  const round = state.round
  if (state.phase !== 'voting' || !round) return { ok: false, reason: 'wrong-phase' }
  if (round.number !== request.round) return { ok: false, reason: 'wrong-round' }
  const isGuesser = round.guesserId === playerId
  const choice = isGuesser ? request.index : request.playerId
  if (choice === undefined) return { ok: false, reason: 'no-choice' }

  if (round.confirmed.includes(playerId)) {
    const current = isGuesser ? round.guess : round.suspects[playerId]
    return current === choice
      ? { ok: true, state, changed: false }
      : { ok: false, reason: 'confirmed' }
  }

  const chosen = isGuesser
    ? chooseItem(state, playerId, { round: request.round, index: request.index! })
    : chooseSuspect(state, playerId, { round: request.round, playerId: request.playerId! })
  if (!chosen.ok) return chosen
  const confirmedRound = { ...chosen.state.round!, confirmed: [...round.confirmed, playerId] }
  const allConfirmed = round.participants.every((id) => confirmedRound.confirmed.includes(id))
  const next = { ...chosen.state, round: confirmedRound }
  return { ok: true, changed: true, state: allConfirmed ? closeVoting(next) : next }
}

// Closes voting: scores the round, adds the points to the totals (which may go below zero),
// and updates the selection history, or voids the round (ticket 13, Scenarios 12 and 13).
// Waiting players become active at the inter-round boundary (UI spec §5). Ticket 18's early
// close calls this too, which is how a round can end with too few valid votes.
export function closeVoting(state: SessionState): SessionState {
  const round = state.round!
  const score = scoreRound(round)
  const scored: SessionState = {
    ...state,
    phase: 'interRound',
    round: { ...round, boostedBefore: state.boostedPlayerIds },
    players: state.players.map((p) => ({
      ...p,
      score: p.score + (score.points[p.id] ?? 0),
      membership: p.membership === 'waiting' ? 'active' : p.membership,
    })),
  }
  return score.voided
    ? recordVoidedRound(scored)
    : recordCompletedRound(
        { ...scored, roundsScored: state.roundsScored + 1 },
        {
          guesserId: round.guesserId,
          participants: round.participants,
          votes: score.votes,
        },
      )
}

type RoundActionResult = { ok: true; state: SessionState } | { ok: false; reason: ActionRefusal }

// The session owner closes voting before everyone has confirmed (ticket 18, Scenarios 1–3).
// Unconfirmed choices count as missing, so the round is scored or voided as usual.
export function closeVotingEarly(
  state: SessionState,
  playerId: string,
  request: { round: number },
): RoundActionResult {
  const refusal = actionRefusal(state, playerId, 'closeVotingEarly', request)
  if (refusal) return { ok: false, reason: refusal }
  return { ok: true, state: closeVoting({ ...state, revision: state.revision + 1 }) }
}

// The session owner voids the round (ticket 18). During a round: no points, every choice cleared,
// no selection history, and on to the inter-round screen (Scenarios 4 and 5). After its results:
// its points come off every total, and the guesser count and voting modifiers go back to how they
// were before it (Scenarios 7 and 8). The round is then marked voided, so this happens once
// (Scenario 10). Item sets already shown stay used (Scenario 9).
export function voidRound(
  state: SessionState,
  playerId: string,
  request: { round: number },
): RoundActionResult {
  const refusal = actionRefusal(state, playerId, 'voidRound', request)
  if (refusal) return { ok: false, reason: refusal }
  const round = state.round!
  if (state.phase === 'interRound') {
    const { points } = scoreRound(round)
    return {
      ok: true,
      state: {
        ...state,
        revision: state.revision + 1,
        boostedPlayerIds: round.boostedBefore,
        roundsScored: state.roundsScored - 1,
        players: state.players.map((p) => ({
          ...p,
          score: p.score - (points[p.id] ?? 0),
          guesserCount: p.id === round.guesserId ? p.guesserCount - 1 : p.guesserCount,
        })),
        round: { ...round, voided: { by: 'owner', in: 'interRound' } },
      },
    }
  }
  return { ok: true, state: voidInProgress(state, 'owner') }
}

// Voids the round in progress (tickets 18 and 19): no points, every choice cleared, no selection
// history, and on to the inter-round screen. Waiting players become active, as at any round's end.
function voidInProgress(state: SessionState, by: RoundVoid['by']): SessionState {
  const round = state.round!
  const phase = state.phase as 'countdown' | 'clues' | 'voting'
  return recordVoidedRound({
    ...state,
    phase: 'interRound',
    revision: state.revision + 1,
    countdownEndsAt: null,
    players: state.players.map((p) =>
      p.membership === 'waiting' ? { ...p, membership: 'active' } : p,
    ),
    round: { ...round, suspects: {}, guess: null, confirmed: [], voided: { by, in: phase } },
  })
}

// The session owner ends the session from the lobby or between rounds (ticket 20, Scenarios 1
// and 2). Every player then gets the final leaderboard; nobody can join or start a round.
export function endSession(
  state: SessionState,
  playerId: string,
  request: { expectedRevision: number },
): { ok: true; state: SessionState } | { ok: false; reason: ActionRefusal } {
  const refusal = actionRefusal(state, playerId, 'endSession', {
    revision: request.expectedRevision,
  })
  if (refusal) return { ok: false, reason: refusal }
  return { ok: true, state: { ...state, phase: 'ended', revision: state.revision + 1 } }
}

export type ReturnRefusal = ActionRefusal

// The session owner takes everyone back to the session lobby between rounds (ticket 14).
// Totals, the selection history and the used item sets are kept.
export function returnToLobby(
  state: SessionState,
  playerId: string,
  request: { expectedRevision: number },
): { ok: true; state: SessionState } | { ok: false; reason: ReturnRefusal } {
  const refusal = actionRefusal(state, playerId, 'returnToLobby', {
    revision: request.expectedRevision,
  })
  if (refusal) return { ok: false, reason: refusal }
  return { ok: true, state: { ...state, phase: 'lobby', revision: state.revision + 1 } }
}

export type LeaveRefusal = 'departed' | ActionRefusal

// A player leaves the session (tickets 15 and 19). They become departed: they keep their total on
// the leaderboard, leave the player list, take no part in later rounds, and their connections are
// dropped (Scenarios 1 and 2). In a round in progress, a participant leaving during the countdown,
// or the guesser leaving later, voids it (Scenarios 3 and 4). An insider stays in the round: a
// confirmed vote still counts, and an unconfirmed one is missing (Scenarios 5–7). The last player
// to leave ends the session (Scenario 8). Ownership then settles (Scenarios 12, 14 and 16).
export function leaveSession(
  state: SessionState,
  playerId: string,
  now: number,
): { ok: true; state: SessionState } | { ok: false; reason: LeaveRefusal } {
  const player = state.players.find((p) => p.id === playerId)
  if (!player || player.membership === 'departed') return { ok: false, reason: 'departed' }
  const refusal = actionRefusal(state, playerId, 'leaveSession')
  if (refusal) return { ok: false, reason: refusal }
  let next: SessionState = {
    ...state,
    revision: state.revision + 1,
    players: state.players.map((p) =>
      p.id === playerId
        ? { ...p, membership: 'departed' as const, awaySince: p.awaySince ?? now }
        : p,
    ),
    connections: state.connections.filter((c) => c.playerId !== playerId),
  }
  if (next.players.every((p) => p.membership === 'departed')) {
    return { ok: true, state: { ...next, phase: 'ended', countdownEndsAt: null } }
  }
  const voids =
    isParticipant(state, playerId) &&
    (state.phase === 'countdown' || state.round!.guesserId === playerId)
  if (voids) next = voidInProgress(next, 'departure')
  return { ok: true, state: settleOwnership(next, now) }
}

// How long a disconnected session owner has to come back before ownership passes on (agreed
// defaults, ticket 19 Scenario 13).
export const OWNER_GRACE_MS = 60_000

// Who may become the session owner by transfer: a connected active player other than the owner
// (ticket 19, Scenario 11).
export const canReceiveOwnership = (state: SessionState, playerId: string) =>
  playerId !== state.ownerId &&
  state.players.some((p) => p.id === playerId && p.membership === 'active') &&
  isConnected(state, playerId)

// The session owner hands ownership to another player, in the lobby or between rounds (ticket 19,
// Scenarios 10 and 11). The phase doesn't change, and the previous owner stays a player.
export function transferOwnership(
  state: SessionState,
  playerId: string,
  request: { playerId: string; expectedRevision: number },
): { ok: true; state: SessionState } | { ok: false; reason: ActionRefusal | 'not-eligible' } {
  const refusal = actionRefusal(state, playerId, 'transferOwnership', {
    revision: request.expectedRevision,
  })
  if (refusal) return { ok: false, reason: refusal }
  if (!canReceiveOwnership(state, request.playerId)) return { ok: false, reason: 'not-eligible' }
  return {
    ok: true,
    state: {
      ...state,
      ownerId: request.playerId,
      revision: state.revision + 1,
    },
  }
}

// Passes ownership on when the session owner is gone: departed, or disconnected for the grace
// period (ticket 19, Scenarios 12–16). It goes to the earliest-joined connected active player.
// If there is none during a round, a connected waiting player takes it, after the round is voided
// and they become active. If nobody is connected, nothing changes, and the first player to
// reconnect takes it. The server runs this after every leave, connect, disconnect and alarm.
export function settleOwnership(state: SessionState, now: number): SessionState {
  if (state.phase === 'ended') return state
  const owner = state.players.find((p) => p.id === state.ownerId)
  const away = owner?.awaySince != null && now - owner.awaySince >= OWNER_GRACE_MS
  if (owner && owner.membership !== 'departed' && !away) return state
  const connected = (membership: Membership) =>
    state.players.find(
      (p) => p.id !== state.ownerId && p.membership === membership && isConnected(state, p.id),
    )
  const active = connected('active')
  if (active) {
    return { ...state, ownerId: active.id, revision: state.revision + 1 }
  }
  const waiting = connected('waiting')
  if (waiting && ROUND_PHASES.includes(state.phase)) {
    return { ...voidInProgress(state, 'departure'), ownerId: waiting.id }
  }
  return state
}

// How long a player can be away during a round before they count as gone (agreed defaults).
export const PERMANENT_DISCONNECT_MS = 2 * 60 * 1000

// Whether a player can no longer act in the round: away for 2 minutes, or left (ticket 21).
function isGone(state: SessionState, playerId: string, now: number): boolean {
  const player = state.players.find((p) => p.id === playerId)
  if (!player || isConnected(state, playerId)) return false
  return player.awaySince !== null && now - player.awaySince >= PERMANENT_DISCONNECT_MS
}

// Acts on permanent disconnections during a round (ticket 21, Scenarios 5–8). A guesser who is
// gone voids the round. In voting, insiders who are gone and haven't confirmed stop holding it
// open: once everyone else has confirmed, voting closes and their votes count as missing.
export function settleDisconnections(state: SessionState, now: number): SessionState {
  const round = state.round
  if (!round || !ROUND_PHASES.includes(state.phase)) return state
  if (isGone(state, round.guesserId, now)) return voidInProgress(state, 'disconnection')
  if (state.phase !== 'voting') return state
  const waitingOn = round.participants.filter(
    (id) => !round.confirmed.includes(id) && !isGone(state, id, now),
  )
  return waitingOn.length === 0 ? closeVoting({ ...state, revision: state.revision + 1 }) : state
}

// Everything that depends on time or connections, run after every change and on the alarm.
export const settle = (state: SessionState, now: number): SessionState =>
  settleDisconnections(settleOwnership(state, now), now)
