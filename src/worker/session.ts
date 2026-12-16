import { DurableObject } from 'cloudflare:workers'
import { generateIdentity } from '../game/identity.ts'
import { projectFor } from '../game/projection.ts'
import {
  addPlayer,
  connect,
  createSession,
  chooseItem,
  chooseSuspect,
  closeVotingEarly,
  confirmChoice,
  disconnect,
  endClues,
  endSession,
  leaveSession,
  returnToLobby,
  endCountdown,
  expiresAt,
  nextDeadline,
  settle,
  touch,
  startRound,
  transferOwnership,
  voidRound,
  updateIdentity,
  type SessionState,
} from '../game/session.ts'
import {
  CLOSE_INVALID_CREDENTIAL,
  CLOSE_LEFT,
  ClientMessage,
  PING,
  PONG,
  type ServerMessage,
} from '../shared/protocol.ts'
import itemsCsv from '../../data/items.csv?raw'
import { parseItemBank, type ItemSet } from '../game/items.ts'
import type { Round, RoundVoid } from '../game/round.ts'
import { hashCredential, newCredential, secureRandom } from './crypto.ts'
import { registryFor } from './registry.ts'

const STATE_KEY = 'state'
// Credential hash -> player ID. Kept outside the game state, so projections can't include it.
const CREDENTIALS_KEY = 'credentials'
// requestId -> player ID, for every create or join request, so a repeat never adds a player.
const REQUESTS_KEY = 'requests'
// Player ID -> plaintext credential, kept only until that player's first connection, so that a
// repeated request can return the same credential (ADR 9).
const PENDING_KEY = 'pendingCredentials'

// Parsed once per isolate, on first use.
let itemBank: ItemSet[] | undefined
const getItemBank = () => (itemBank ??= parseItemBank(itemsCsv))

export interface IssuedPlayer {
  sessionId: string
  code: string
  playerId: string
  credential: string
}

export type JoinResult =
  | { ok: true; issued: IssuedPlayer }
  | { ok: false; reason: 'not-found' | 'ended' | 'full' | 'used' }

interface SocketAttachment {
  connectionId: string
  // Null until the socket's hello message proves which player it belongs to (ADR 9).
  playerId: string | null
}

// One instance per game session (ADR 4). It holds every player's WebSocket through the
// Hibernation API, so an idle session is evicted from memory without closing the sockets.
// Nothing is kept in memory between events: state is read from storage each time, because
// the object may have hibernated since the last event.
export class Session extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env)
    // Answer keep-alive pings without waking the object.
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair(PING, PONG))
  }

  // Creates the session with its owner (ticket 03). Returns the same result for a repeated
  // request until the owner connects, then null.
  async create(sessionId: string, requestId: string): Promise<IssuedPlayer | null> {
    // Block other events while awaiting the registry, so two concurrent requests can't both create.
    return this.ctx.blockConcurrencyWhile(async () => {
      if (await this.load()) {
        const repeat = await this.repeatedRequest(requestId)
        return repeat?.ok ? repeat.issued : null
      }
      const code = await registryFor(this.env).claim(sessionId)
      const playerId = crypto.randomUUID()
      const state = createSession({
        sessionId,
        code,
        owner: { id: playerId, ...generateIdentity(Math.random) },
        now: Date.now(),
      })
      return this.issue(state, requestId, playerId)
    })
  }

  // Adds a new player (ticket 04). Idempotent per requestId, like create().
  async join(requestId: string): Promise<JoinResult> {
    return this.ctx.blockConcurrencyWhile(async () => {
      const current = await this.load()
      if (!current) return { ok: false, reason: 'not-found' }
      const repeat = await this.repeatedRequest(requestId)
      if (repeat) return repeat

      const playerId = crypto.randomUUID()
      // Every player, departed ones included, so their words stay in use (feedback ticket 06).
      const identity = generateIdentity(Math.random, current.players)
      const added = addPlayer(current, { id: playerId, ...identity }, Date.now())
      if (!added.ok) return added
      const issued = await this.issue(added.state, requestId, playerId)
      this.broadcast(added.state)
      return { ok: true, issued }
    })
  }

  async fetch(request: Request): Promise<Response> {
    if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
      return new Response('Expected a WebSocket upgrade', { status: 426 })
    }
    // A socket to a session that has expired is still accepted: its hello is then refused with
    // CLOSE_INVALID_CREDENTIAL, which a browser can see. A refused upgrade looks like a network
    // failure, so the client would keep retrying (ticket 21, Scenario 21).

    const { 0: client, 1: server } = new WebSocketPair()
    this.ctx.acceptWebSocket(server)
    const attachment: SocketAttachment = { connectionId: crypto.randomUUID(), playerId: null }
    server.serializeAttachment(attachment)
    // Nothing is sent until the client's hello message identifies the player.
    return new Response(null, { status: 101, webSocket: client })
  }

  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer): Promise<void> {
    const parsed = parseClientMessage(raw)
    if (!parsed) {
      ws.close(1008, 'Invalid message')
      return
    }
    if (parsed.type === 'hello') {
      await this.hello(ws, parsed.credential)
      return
    }
    // Every other message is an intent, and needs a socket that has said hello.
    const { playerId } = ws.deserializeAttachment() as SocketAttachment
    const current = await this.load()
    if (!playerId || !current) {
      ws.close(CLOSE_INVALID_CREDENTIAL, 'Say hello first')
      return
    }
    if (parsed.type === 'startRound') {
      const result = startRound(
        current,
        { playerId, expectedRevision: parsed.expectedRevision },
        Date.now(),
        { bank: getItemBank(), random: secureRandom },
      )
      if (result.ok) await this.update(result.state)
      else this.reject(ws, current, playerId, parsed.type, result.reason)
    }
    if (parsed.type === 'chooseSuspect' || parsed.type === 'chooseItem') {
      const result =
        parsed.type === 'chooseSuspect'
          ? chooseSuspect(current, playerId, parsed)
          : chooseItem(current, playerId, parsed)
      if (!result.ok) {
        this.reject(ws, current, playerId, parsed.type, result.reason)
        return
      }
      // A choice is private, so only the chooser's own sockets hear about it.
      await this.ctx.storage.put(STATE_KEY, result.state)
      this.broadcast(result.state, [playerId])
      return
    }
    if (parsed.type === 'confirmChoice') {
      const { requestId } = parsed
      const result = confirmChoice(current, playerId, parsed)
      if (!result.ok) {
        this.send(ws, { type: 'rejected', intent: parsed.type, reason: result.reason, requestId })
        return
      }
      if (result.changed) {
        if (result.state.phase !== current.phase) {
          // Voting closed: everyone moves on.
          await this.update(result.state)
        } else {
          // Only players who have confirmed learn the new count, so its timing reveals nothing
          // to players still voting (ticket 12, Scenarios 12 and 13).
          await this.ctx.storage.put(STATE_KEY, result.state)
          this.broadcast(result.state, result.state.round!.confirmed)
        }
      }
      // The snapshot goes first, so the choice shows as locked when the reply arrives.
      this.send(ws, { type: 'accepted', requestId })
      return
    }
    if (parsed.type === 'leaveSession') {
      const result = leaveSession(current, playerId, Date.now())
      if (!result.ok) {
        this.reject(ws, current, playerId, parsed.type, result.reason)
        return
      }
      // The credential stops working, so the player can't come back as themselves.
      const credentials = await this.getMap(CREDENTIALS_KEY)
      const pending = await this.getMap(PENDING_KEY)
      for (const [hash, id] of Object.entries(credentials))
        if (id === playerId) delete credentials[hash]
      delete pending[playerId]
      await this.ctx.storage.put({ [CREDENTIALS_KEY]: credentials, [PENDING_KEY]: pending })
      await this.update(result.state)
      for (const socket of this.ctx.getWebSockets()) {
        const attachment = socket.deserializeAttachment() as SocketAttachment | null
        if (attachment?.playerId === playerId) socket.close(CLOSE_LEFT, 'Left the session')
      }
      return
    }
    if (parsed.type === 'endSession') {
      const result = endSession(current, playerId, parsed)
      if (result.ok) await this.update(result.state)
      else this.reject(ws, current, playerId, parsed.type, result.reason)
      return
    }
    if (parsed.type === 'transferOwnership') {
      const result = transferOwnership(current, playerId, parsed)
      if (result.ok) await this.update(result.state)
      else this.reject(ws, current, playerId, parsed.type, result.reason)
      return
    }
    if (parsed.type === 'returnToLobby') {
      const result = returnToLobby(current, playerId, parsed)
      if (result.ok) await this.update(result.state)
      else this.reject(ws, current, playerId, parsed.type, result.reason)
      return
    }
    if (parsed.type === 'closeVotingEarly' || parsed.type === 'voidRound') {
      const act = parsed.type === 'closeVotingEarly' ? closeVotingEarly : voidRound
      const result = act(current, playerId, parsed)
      if (result.ok) await this.update(result.state)
      else this.reject(ws, current, playerId, parsed.type, result.reason)
      return
    }
    if (parsed.type === 'endClues') {
      const result = endClues(current, playerId, parsed)
      if (result.ok) await this.update(result.state)
      else this.reject(ws, current, playerId, parsed.type, result.reason)
      return
    }
    if (parsed.type === 'updateIdentity') {
      // Always the socket's own player, so no one can change another player (ticket 06).
      const { requestId, handle, icon } = parsed
      const result = updateIdentity(current, playerId, { handle, icon })
      if (!result.ok) {
        this.send(ws, { type: 'rejected', intent: parsed.type, reason: result.reason, requestId })
        return
      }
      // The new snapshot goes out first, so the sender's view is current when the sheet closes.
      await this.update(result.state)
      this.send(ws, { type: 'accepted', requestId })
    }
  }

  // Tells one player that an intent was refused, then resends their current view.
  private reject(
    ws: WebSocket,
    state: SessionState,
    playerId: string,
    intent: string,
    reason: string,
  ): void {
    this.send(ws, { type: 'rejected', intent, reason })
    this.send(ws, this.snapshotFor(state, playerId))
  }

  async webSocketClose(ws: WebSocket): Promise<void> {
    await this.dropSocket(ws)
  }

  async webSocketError(ws: WebSocket): Promise<void> {
    await this.dropSocket(ws)
  }

  // Saves the new state with a fresh credential for the player, recording the request.
  private async issue(
    state: SessionState,
    requestId: string,
    playerId: string,
  ): Promise<IssuedPlayer> {
    const credential = newCredential()
    const credentials = await this.getMap(CREDENTIALS_KEY)
    const requests = await this.getMap(REQUESTS_KEY)
    const pending = await this.getMap(PENDING_KEY)
    credentials[await hashCredential(credential)] = playerId
    requests[requestId] = playerId
    pending[playerId] = credential
    await this.ctx.storage.put({
      [STATE_KEY]: state,
      [CREDENTIALS_KEY]: credentials,
      [REQUESTS_KEY]: requests,
      [PENDING_KEY]: pending,
    })
    // A session nobody ever connects to still expires (ticket 21).
    await this.scheduleAlarm(state, Date.now())
    return { sessionId: state.sessionId, code: state.code, playerId, credential }
  }

  // For a request seen before: the same player again, or 'used' once that player has connected.
  private async repeatedRequest(requestId: string): Promise<JoinResult | null> {
    const playerId = (await this.getMap(REQUESTS_KEY))[requestId]
    if (!playerId) return null
    const credential = (await this.getMap(PENDING_KEY))[playerId]
    const current = await this.load()
    if (!credential || !current) return { ok: false, reason: 'used' }
    return {
      ok: true,
      issued: { sessionId: current.sessionId, code: current.code, playerId, credential },
    }
  }

  private async hello(ws: WebSocket, credential: string): Promise<void> {
    const attachment = ws.deserializeAttachment() as SocketAttachment
    if (attachment.playerId) return

    const playerId = (await this.getMap(CREDENTIALS_KEY))[await hashCredential(credential)]
    const current = await this.load()
    if (!playerId || !current) {
      ws.close(CLOSE_INVALID_CREDENTIAL, 'Invalid credential')
      return
    }

    ws.serializeAttachment({ ...attachment, playerId } satisfies SocketAttachment)
    const pending = await this.getMap(PENDING_KEY)
    if (playerId in pending) {
      delete pending[playerId]
      await this.ctx.storage.put(PENDING_KEY, pending)
    }
    // The first player back after the session owner left alone takes over (ticket 19).
    await this.update(connect(current, { connectionId: attachment.connectionId, playerId }))
  }

  private async dropSocket(ws: WebSocket): Promise<void> {
    const attachment = ws.deserializeAttachment() as SocketAttachment | null
    const current = await this.load()
    if (!attachment?.playerId || !current) return
    await this.update(disconnect(current, attachment.connectionId, Date.now()))
  }

  // Runs every deadline: the countdown (ticket 10), the owner's grace period (ticket 19), the
  // 2-minute rule for players away during a round, and expiry (ticket 21). Safe to run late,
  // early or twice.
  async alarm(): Promise<void> {
    const current = await this.load()
    if (!current) return
    const now = Date.now()
    if (now >= expiresAt(current)) return this.expire(current)
    const next = settle(endCountdown(current, now), now)
    if (next === current) await this.scheduleAlarm(current, now)
    else await this.update(next)
  }

  // Every change goes through here. Settling first acts on any deadline the change has made due,
  // such as voting no longer waiting on a player who is gone (ticket 21).
  private async update(changed: SessionState): Promise<void> {
    const now = Date.now()
    const next = touch(settle(endCountdown(changed, now), now), now)
    await this.ctx.storage.put(STATE_KEY, next)
    await this.scheduleAlarm(next, now)
    this.broadcast(next)
  }

  // Expiry (ticket 21, Scenarios 10, 12 and 13): the sockets close, the code is freed, and all of
  // the session's storage goes, credentials included, so no credential can resume it.
  private async expire(state: SessionState): Promise<void> {
    for (const ws of this.ctx.getWebSockets()) ws.close(CLOSE_INVALID_CREDENTIAL, 'Session expired')
    await registryFor(this.env).release(state.code, state.sessionId)
    await this.ctx.storage.deleteAlarm()
    await this.ctx.storage.deleteAll()
  }

  // An object has one alarm, so it is always set for the earliest pending deadline (ADR 4).
  private async scheduleAlarm(state: SessionState, now: number): Promise<void> {
    const deadline = nextDeadline(state, now)
    const current = await this.ctx.storage.getAlarm()
    if (deadline === current) return
    if (deadline === null) await this.ctx.storage.deleteAlarm()
    else await this.ctx.storage.setAlarm(deadline)
  }

  // Sends each authenticated socket its own player's projection, never the raw state; or only
  // one player's sockets.
  private broadcast(state: SessionState, onlyPlayerIds?: readonly string[]): void {
    for (const ws of this.ctx.getWebSockets()) {
      const attachment = ws.deserializeAttachment() as SocketAttachment | null
      if (!attachment?.playerId) continue
      if (onlyPlayerIds && !onlyPlayerIds.includes(attachment.playerId)) continue
      if (!state.connections.some((c) => c.connectionId === attachment.connectionId)) continue
      this.send(ws, this.snapshotFor(state, attachment.playerId))
    }
  }

  private snapshotFor(state: SessionState, playerId: string): ServerMessage {
    return { type: 'snapshot', view: projectFor(state, playerId), serverTime: Date.now() }
  }

  private send(ws: WebSocket, message: ServerMessage): void {
    try {
      ws.send(JSON.stringify(message))
    } catch {
      // The socket is closing; its close handler will update the state.
    }
  }

  private async load(): Promise<SessionState | undefined> {
    // Sessions saved before ticket 05 have no round fields.
    const stored = await this.ctx.storage.get<Partial<SessionState>>(STATE_KEY)
    const legacy = (stored ?? {}) as { ownerAwaySince?: number | null }
    return (
      stored &&
      ({
        roundNumber: 0,
        countdownEndsAt: null,
        usedItemSetIds: [],
        boostedPlayerIds: [],
        roundsScored: 0,
        lastActivityAt: Date.now(),
        endedAt: null,
        ...stored,
        // Rounds saved before ticket 11 have no choices.
        round: stored.round ? loadRound(stored.round) : null,
        // Sessions saved before ticket 21 kept only the owner's away time.
        players: (stored.players ?? []).map((p) => ({
          ...p,
          guesserCount: p.guesserCount ?? 0,
          awaySince:
            p.awaySince ?? (p.id === stored.ownerId ? (legacy.ownerAwaySince ?? null) : null),
        })),
      } as SessionState)
    )
  }

  private async getMap(key: string): Promise<Record<string, string>> {
    return (await this.ctx.storage.get<Record<string, string>>(key)) ?? {}
  }
}

// Rounds saved before ticket 11 have no choices; before ticket 19, a session owner's void was
// stored as ownerVoid.
function loadRound(stored: Partial<Round> & { ownerVoid?: RoundVoid['in'] | null }): Round {
  const { ownerVoid, ...round } = stored
  return {
    suspects: {},
    guess: null,
    confirmed: [],
    boostedBefore: [],
    voided: ownerVoid ? { by: 'owner', in: ownerVoid } : null,
    ...round,
  } as Round
}

function parseClientMessage(raw: string | ArrayBuffer): ClientMessage | null {
  if (typeof raw !== 'string') return null
  try {
    const result = ClientMessage.safeParse(JSON.parse(raw))
    return result.success ? result.data : null
  } catch {
    return null
  }
}
