import { SELF, env } from 'cloudflare:test'
import { afterEach, describe, expect, it } from 'vitest'
import {
  CLOSE_INVALID_CREDENTIAL,
  CreateSessionResponse,
  ServerMessage,
  type SessionView,
} from '../shared/protocol.ts'
import { registryFor } from './registry.ts'

const LIVE_UPDATE_LIMIT_MS = 1000
const BASE = 'http://misword.test'
const open: WebSocket[] = []

afterEach(() => {
  for (const ws of open.splice(0)) ws.close()
})

async function postCreate(requestId: string = crypto.randomUUID()) {
  return SELF.fetch(`${BASE}/api/sessions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ requestId }),
  })
}

async function createSession(requestId?: string): Promise<CreateSessionResponse> {
  const res = await postCreate(requestId)
  expect(res.status).toBe(201)
  return CreateSessionResponse.parse(await res.json())
}

// A connected test client that sends hello and records every snapshot it receives.
async function connectAs(sessionId: string, credential: string) {
  const res = await SELF.fetch(`${BASE}/api/sessions/${sessionId}/ws`, {
    headers: { Upgrade: 'websocket' },
  })
  const ws = res.webSocket
  if (!ws) throw new Error(`Expected a WebSocket, got status ${res.status}`)
  ws.accept()
  open.push(ws)

  const views: SessionView[] = []
  let closeCode: number | null = null
  const waiters: Array<() => void> = []
  const wake = () => waiters.splice(0).forEach((w) => w())
  ws.addEventListener('message', (event) => {
    views.push(ServerMessage.parse(JSON.parse(event.data as string)).view)
    wake()
  })
  ws.addEventListener('close', (event) => {
    closeCode = event.code
    wake()
  })
  ws.send(JSON.stringify({ type: 'hello', credential }))

  async function waitFor<T>(check: () => T | undefined, what: string): Promise<T> {
    const deadline = Date.now() + LIVE_UPDATE_LIMIT_MS
    for (;;) {
      const found = check()
      if (found !== undefined) return found
      const remaining = deadline - Date.now()
      if (remaining <= 0) throw new Error(`Timed out waiting for ${what}`)
      await new Promise<void>((resolve) => {
        waiters.push(resolve)
        setTimeout(resolve, remaining)
      })
    }
  }

  return {
    ws,
    views,
    nextViewAfter: (revision: number) =>
      waitFor(() => views.find((v) => v.revision > revision), `a view after ${revision}`),
    closed: () => waitFor(() => closeCode ?? undefined, 'the socket to close'),
  }
}

describe('POST /api/sessions', () => {
  // Scenarios 1, 3, 4 and 5.
  it('creates a session owned by the creator, with a generated identity and score of zero', async () => {
    const created = await createSession()
    expect(created.code).toMatch(/^\d{4}$/)
    expect(created.url).toBe(`${BASE}/s/${created.sessionId}`)
    expect(created.url).not.toContain(created.credential)
    expect(created.credential.length).toBeGreaterThanOrEqual(40)

    const owner = await connectAs(created.sessionId, created.credential)
    const view = await owner.nextViewAfter(0)
    expect(view.you).toBe(created.playerId)
    expect(view.code).toBe(created.code)
    expect(view.phase).toBe('lobby')
    expect(view.players).toHaveLength(1)
    expect(view.players[0]).toMatchObject({ id: created.playerId, score: 0, isOwner: true })
    expect(view.players[0]?.handle).toMatch(/^\w+ \w+$/)
    expect(view.players[0]?.icon).not.toBe('')
  })

  // Scenario 6.
  it('returns the same session for a repeated request, and refuses it once the owner has connected', async () => {
    const requestId = crypto.randomUUID()
    const first = await createSession(requestId)
    const again = await createSession(requestId)
    expect(again).toEqual(first)

    const owner = await connectAs(first.sessionId, first.credential)
    await owner.nextViewAfter(0)
    expect((await postCreate(requestId)).status).toBe(409)
  })

  it('gives different requests different sessions and codes', async () => {
    const [a, b] = await Promise.all([createSession(), createSession()])
    expect(a.sessionId).not.toBe(b.sessionId)
    expect(a.code).not.toBe(b.code)
  })

  it('rejects a request without a valid requestId', async () => {
    const res = await SELF.fetch(`${BASE}/api/sessions`, { method: 'POST', body: '{}' })
    expect(res.status).toBe(400)
  })
})

describe('Session sockets', () => {
  it('closes a socket whose credential is wrong, without sending any state', async () => {
    const created = await createSession()
    const intruder = await connectAs(created.sessionId, 'not-the-credential')
    expect(await intruder.closed()).toBe(CLOSE_INVALID_CREDENTIAL)
    expect(intruder.views).toHaveLength(0)
  })

  it("rejects one session's credential in another session", async () => {
    const [a, b] = await Promise.all([createSession(), createSession()])
    const socket = await connectAs(b.sessionId, a.credential)
    expect(await socket.closed()).toBe(CLOSE_INVALID_CREDENTIAL)
  })

  // Ticket 02, Scenarios 1 and 6: every connected socket gets the update within one second.
  it('sends every open socket an update within 1s, and counts two tabs as one player', async () => {
    const created = await createSession()
    const tab1 = await connectAs(created.sessionId, created.credential)
    const before = (await tab1.nextViewAfter(0)).revision

    const started = Date.now()
    const tab2 = await connectAs(created.sessionId, created.credential)
    const [view1] = await Promise.all([tab1.nextViewAfter(before), tab2.nextViewAfter(0)])
    expect(Date.now() - started).toBeLessThan(LIVE_UPDATE_LIMIT_MS)
    expect(view1.players).toHaveLength(1)

    tab2.ws.close()
    const after = await tab1.nextViewAfter(view1.revision)
    expect(after.players[0]?.connected).toBe(true)
  })

  it('rejects a socket for a session that does not exist', async () => {
    const res = await SELF.fetch(`${BASE}/api/sessions/not-a-session/ws`, {
      headers: { Upgrade: 'websocket' },
    })
    expect(res.status).toBe(404)
  })
})

describe('Registry', () => {
  // Scenario 2.
  it('gives every session a distinct four-digit code, and the same code on a repeat claim', async () => {
    const registry = registryFor(env)
    const codes = await Promise.all(
      Array.from({ length: 200 }, (_, i) => registry.claim(`registry-test-${i}`)),
    )
    expect(new Set(codes).size).toBe(200)
    expect(codes.every((c) => /^\d{4}$/.test(c))).toBe(true)
    expect(await registry.claim('registry-test-7')).toBe(codes[7])
  })

  it('looks up a code, and releases it only for its own session', async () => {
    const registry = registryFor(env)
    const code = await registry.claim('lookup-test')
    expect(await registry.lookup(code)).toBe('lookup-test')
    await registry.release(code, 'some-other-session')
    expect(await registry.lookup(code)).toBe('lookup-test')
    await registry.release(code, 'lookup-test')
    expect(await registry.lookup(code)).toBeNull()
  })
})
