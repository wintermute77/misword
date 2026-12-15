import { DurableObject } from 'cloudflare:workers'
import { projectFor } from '../game/projection.ts'
import { connect, createSession, disconnect, type SessionState } from '../game/session.ts'
import { PING, PONG, type ServerMessage } from '../shared/protocol.ts'

const STATE_KEY = 'state'

interface SocketAttachment {
  connectionId: string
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

  // Called once, by the Worker, when the session is created.
  async init(sessionId: string): Promise<void> {
    if (await this.load()) return
    await this.save(createSession(sessionId))
  }

  async fetch(request: Request): Promise<Response> {
    if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
      return new Response('Expected a WebSocket upgrade', { status: 426 })
    }
    const current = await this.load()
    if (!current) return new Response('Session not found', { status: 404 })

    const { 0: client, 1: server } = new WebSocketPair()
    const attachment: SocketAttachment = { connectionId: crypto.randomUUID() }
    this.ctx.acceptWebSocket(server)
    server.serializeAttachment(attachment)

    await this.update(connect(current, attachment.connectionId))
    return new Response(null, { status: 101, webSocket: client })
  }

  async webSocketMessage(): Promise<void> {
    // Clients send no messages yet; pings are answered by the auto-response.
  }

  async webSocketClose(ws: WebSocket): Promise<void> {
    await this.dropSocket(ws)
  }

  async webSocketError(ws: WebSocket): Promise<void> {
    await this.dropSocket(ws)
  }

  private async dropSocket(ws: WebSocket): Promise<void> {
    const current = await this.load()
    const attachment = ws.deserializeAttachment() as SocketAttachment | null
    if (!current || !attachment) return
    await this.update(disconnect(current, attachment.connectionId))
  }

  private async update(next: SessionState): Promise<void> {
    await this.save(next)
    this.broadcast(next)
  }

  // Sends each socket its own projection; never the raw state.
  private broadcast(state: SessionState): void {
    for (const ws of this.ctx.getWebSockets()) {
      const attachment = ws.deserializeAttachment() as SocketAttachment | null
      if (!attachment || !state.connections.includes(attachment.connectionId)) continue
      const message: ServerMessage = {
        type: 'snapshot',
        view: projectFor(state, attachment.connectionId),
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

  private save(state: SessionState): Promise<void> {
    return this.ctx.storage.put(STATE_KEY, state)
  }
}
