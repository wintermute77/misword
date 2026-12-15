import { SELF } from 'cloudflare:test'
import { afterEach, describe, expect, it } from 'vitest'
import { ServerMessage, type SessionView } from '../shared/protocol.ts'

// Ticket 02, Scenarios 1, 2 and 6: every connected player receives their own updated view
// within one second of a change on the server.

const LIVE_UPDATE_LIMIT_MS = 1000
const open: WebSocket[] = []

afterEach(() => {
  for (const ws of open.splice(0)) ws.close()
})

async function createSession(): Promise<string> {
  const res = await SELF.fetch('http://misword.test/api/sessions', { method: 'POST' })
  expect(res.status).toBe(201)
  const body: { sessionId: string } = await res.json()
  return body.sessionId
}

// A connected test client that records every snapshot it receives.
async function join(sessionId: string) {
  const res = await SELF.fetch(`http://misword.test/api/sessions/${sessionId}/ws`, {
    headers: { Upgrade: 'websocket' },
  })
  const ws = res.webSocket
  if (!ws) throw new Error(`Expected a WebSocket, got status ${res.status}`)
  ws.accept()
  open.push(ws)

  const views: SessionView[] = []
  const waiters: Array<() => void> = []
  ws.addEventListener('message', (event) => {
    const message = ServerMessage.parse(JSON.parse(event.data as string))
    views.push(message.view)
    for (const wake of waiters.splice(0)) wake()
  })

  // Resolves with the first view whose revision is above `revision`.
  async function nextViewAfter(revision: number): Promise<SessionView> {
    const deadline = Date.now() + LIVE_UPDATE_LIMIT_MS
    for (;;) {
      const found = views.find((v) => v.revision > revision)
      if (found) return found
      const remaining = deadline - Date.now()
      if (remaining <= 0) throw new Error(`No view after revision ${revision} within 1s`)
      await new Promise<void>((resolve) => {
        waiters.push(resolve)
        setTimeout(resolve, remaining)
      })
    }
  }

  return { ws, views, nextViewAfter }
}

describe('Session live updates', () => {
  it('sends a new joiner its own view, marking only that connection as "you"', async () => {
    const sessionId = await createSession()
    const a = await join(sessionId)
    const view = await a.nextViewAfter(0)
    expect(view.sessionId).toBe(sessionId)
    expect(view.phase).toBe('lobby')
    expect(view.connections).toHaveLength(1)
    expect(view.connections[0]?.you).toBe(true)
  })

  it('sends every connected player an updated, personal view within 1s when someone joins', async () => {
    const sessionId = await createSession()
    const a = await join(sessionId)
    const b = await join(sessionId)
    const before = (await b.nextViewAfter(0)).revision

    const started = Date.now()
    await join(sessionId)
    const [viewA, viewB] = await Promise.all([a.nextViewAfter(before), b.nextViewAfter(before)])
    expect(Date.now() - started).toBeLessThan(LIVE_UPDATE_LIMIT_MS)

    expect(viewA.connections).toHaveLength(3)
    expect(viewB.connections).toHaveLength(3)
    // Each player is "you" in their own view only.
    expect(viewA.connections.map((c) => c.you)).toEqual([true, false, false])
    expect(viewB.connections.map((c) => c.you)).toEqual([false, true, false])
  })

  it('updates the remaining players when someone disconnects', async () => {
    const sessionId = await createSession()
    const a = await join(sessionId)
    const b = await join(sessionId)
    const before = (await a.nextViewAfter(1)).revision

    b.ws.close()
    const view = await a.nextViewAfter(before)
    expect(view.connections).toEqual([{ id: view.connections[0]?.id, you: true }])
  })

  it('rejects a socket for a session that does not exist', async () => {
    const res = await SELF.fetch('http://misword.test/api/sessions/not-a-session/ws', {
      headers: { Upgrade: 'websocket' },
    })
    expect(res.status).toBe(404)
  })
})
