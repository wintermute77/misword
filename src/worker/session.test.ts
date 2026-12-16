import { SELF, env } from 'cloudflare:test'
import { afterEach, describe, expect, it } from 'vitest'
import { CLOSE_INVALID_CREDENTIAL } from '../shared/protocol.ts'
import { registryFor } from './registry.ts'
import {
  BASE,
  LIVE_UPDATE_LIMIT_MS,
  closeAllSockets,
  connectAs,
  createSession,
  postCreate,
} from './test-helpers.ts'

afterEach(closeAllSockets)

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

  // Closed as an invalid credential, which a browser can see (ticket 21, Scenario 21).
  it('rejects a socket for a session that does not exist', async () => {
    const res = await SELF.fetch(`${BASE}/api/sessions/not-a-session/ws`, {
      headers: { Upgrade: 'websocket' },
    })
    expect(res.status).toBe(101)
    const closed = new Promise<number>((resolve) =>
      res.webSocket!.addEventListener('close', (event) => resolve(event.code)),
    )
    res.webSocket!.accept()
    expect(await closed).toBe(CLOSE_INVALID_CREDENTIAL)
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
