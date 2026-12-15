import { DurableObject } from 'cloudflare:workers'
import { generateIdentity } from '../game/identity.ts'
import { projectFor } from '../game/projection.ts'
import { connect, createSession, disconnect, type SessionState } from '../game/session.ts'
import {
  CLOSE_INVALID_CREDENTIAL,
  ClientMessage,
  PING,
  PONG,
  type ServerMessage,
} from '../shared/protocol.ts'
import { hashCredential, newCredential } from './crypto.ts'
import { registryFor } from './registry.ts'

const STATE_KEY = 'state'
// Credential hash -> player ID. Kept outside the game state, so projections can't include it.
const CREDENTIALS_KEY = 'credentials'
// The create() result, kept only until the owner's first connection, so that a repeated
// create request can return the same credential.
const PENDING_CREATION_KEY = 'pendingCreation'

export interface CreatedSession {
  sessionId: string
  code: string
  playerId: string
  credential: string
}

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

  // Creates the session with its owner. Called by the Worker for POST /api/sessions.
  // Returns the same result if called again before the owner connects, or null afterwards.
  async create(sessionId: string): Promise<CreatedSession | null> {
    // Block other events while awaiting the registry, so two concurrent requests can't both create.
    return this.ctx.blockConcurrencyWhile(async () => {
      if (await this.load()) {
        return (await this.ctx.storage.get<CreatedSession>(PENDING_CREATION_KEY)) ?? null
      }
      const code = await registryFor(this.env).claim(sessionId)
      const playerId = crypto.randomUUID()
      const credential = newCredential()
      const state = createSession({
        sessionId,
        code,
        owner: { id: playerId, ...generateIdentity(Math.random) },
        now: Date.now(),
      })
      const created: CreatedSession = { sessionId, code, playerId, credential }
      await this.ctx.storage.put({
        [STATE_KEY]: state,
        [CREDENTIALS_KEY]: { [await hashCredential(credential)]: playerId },
        [PENDING_CREATION_KEY]: created,
      })
      return created
    })
  }

  async fetch(request: Request): Promise<Response> {
    if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
      return new Response('Expected a WebSocket upgrade', { status: 426 })
    }
    if (!(await this.load())) return new Response('Session not found', { status: 404 })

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
    if (parsed.type === 'hello') await this.hello(ws, parsed.credential)
  }

  async webSocketClose(ws: WebSocket): Promise<void> {
    await this.dropSocket(ws)
  }

  async webSocketError(ws: WebSocket): Promise<void> {
    await this.dropSocket(ws)
  }

  private async hello(ws: WebSocket, credential: string): Promise<void> {
    const attachment = ws.deserializeAttachment() as SocketAttachment
    if (attachment.playerId) return

    const credentials = (await this.ctx.storage.get<Record<string, string>>(CREDENTIALS_KEY)) ?? {}
    const playerId = credentials[await hashCredential(credential)]
    const current = await this.load()
    if (!playerId || !current) {
      ws.close(CLOSE_INVALID_CREDENTIAL, 'Invalid credential')
      return
    }

    ws.serializeAttachment({ ...attachment, playerId } satisfies SocketAttachment)
    await this.ctx.storage.delete(PENDING_CREATION_KEY)
    await this.update(connect(current, { connectionId: attachment.connectionId, playerId }))
  }

  private async dropSocket(ws: WebSocket): Promise<void> {
    const attachment = ws.deserializeAttachment() as SocketAttachment | null
    const current = await this.load()
    if (!attachment?.playerId || !current) return
    await this.update(disconnect(current, attachment.connectionId))
  }

  private async update(next: SessionState): Promise<void> {
    await this.ctx.storage.put(STATE_KEY, next)
    this.broadcast(next)
  }

  // Sends each authenticated socket its own player's projection; never the raw state.
  private broadcast(state: SessionState): void {
    for (const ws of this.ctx.getWebSockets()) {
      const attachment = ws.deserializeAttachment() as SocketAttachment | null
      if (!attachment?.playerId) continue
      if (!state.connections.some((c) => c.connectionId === attachment.connectionId)) continue
      const message: ServerMessage = {
        type: 'snapshot',
        view: projectFor(state, attachment.playerId),
      }
      try {
        ws.send(JSON.stringify(message))
      } catch {
        // The socket is closing; its close handler will update the state.
      }
    }
  }

  private load(): Promise<SessionState | undefined> {
    return this.ctx.storage.get<SessionState>(STATE_KEY)
  }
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
