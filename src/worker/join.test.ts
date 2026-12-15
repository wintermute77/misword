import { SELF, env, runInDurableObject } from 'cloudflare:test'
import { afterEach, describe, expect, it } from 'vitest'
import type { SessionState } from '../game/session.ts'
import { MAX_PLAYERS } from '../game/session.ts'
import { registryFor } from './registry.ts'
import {
  BASE,
  LIVE_UPDATE_LIMIT_MS,
  closeAllSockets,
  connectAs,
  createSession,
  joinSession,
  postJoin,
  postJson,
} from './test-helpers.ts'

// Ticket 04: joining a session by session code or session URL.

afterEach(closeAllSockets)

const sessionStub = (sessionId: string) => env.SESSION.get(env.SESSION.idFromString(sessionId))

describe('POST /api/sessions/resolve', () => {
  it('turns a session code into its session ID, without creating a membership', async () => {
    const created = await createSession()
    const res = await postJson('/api/sessions/resolve', { code: created.code })
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ sessionId: created.sessionId })
  })

  // Scenario 3.
  it('keeps leading zeros: 0042 finds the session that holds 0042', async () => {
    await runInDurableObject(registryFor(env), (_instance, state) => {
      state.storage.sql.exec('DELETE FROM codes WHERE code = ?', '0042')
      state.storage.sql.exec("INSERT INTO codes VALUES ('0042', 'session-0042', 0)")
    })
    const res = await postJson('/api/sessions/resolve', { code: '0042' })
    expect(await res.json()).toEqual({ sessionId: 'session-0042' })
  })

  // Scenarios 10–13.
  it.each([
    [undefined, 'required'],
    ['', 'required'],
    ['12a4', 'not-digits'],
    ['123', 'too-short'],
    ['12345', 'too-long'],
  ])('rejects %j with %s', async (code, error) => {
    const res = await postJson('/api/sessions/resolve', { code })
    expect(res.status).toBe(400)
    expect(await res.json()).toEqual({ error })
  })

  // Scenario 9.
  it('returns 404 for a code that no active session uses', async () => {
    await runInDurableObject(registryFor(env), (_instance, state) => {
      state.storage.sql.exec('DELETE FROM codes WHERE code = ?', '9999')
    })
    const res = await postJson('/api/sessions/resolve', { code: '9999' })
    expect(res.status).toBe(404)
    expect(await res.json()).toEqual({ error: 'not-found' })
  })
})

describe('POST /api/sessions/:id/join', () => {
  // Scenarios 1, 2, 4 and 5.
  it('adds an active player with a generated identity, a score of zero and a working credential', async () => {
    const created = await createSession()
    const joined = await joinSession(created.sessionId)
    expect(joined.sessionId).toBe(created.sessionId)
    expect(joined.code).toBe(created.code)
    expect(joined.url).toBe(`${BASE}/s/${created.sessionId}`)
    expect(joined.playerId).not.toBe(created.playerId)

    const socket = await connectAs(joined.sessionId, joined.credential)
    const view = await socket.nextViewAfter(0)
    expect(view.you).toBe(joined.playerId)
    const me = view.players.find((p) => p.id === joined.playerId)
    expect(me).toMatchObject({ membership: 'active', score: 0, isOwner: false })
    const owner = view.players.find((p) => p.id === created.playerId)
    expect(me?.handle.toLowerCase()).not.toBe(owner?.handle.toLowerCase())
  })

  // Scenario 8.
  it('creates a separate player for each device without a credential', async () => {
    const created = await createSession()
    const a = await joinSession(created.sessionId)
    const b = await joinSession(created.sessionId)
    expect(a.playerId).not.toBe(b.playerId)
    const view = await (await connectAs(a.sessionId, a.credential)).nextViewAfter(0)
    expect(view.players).toHaveLength(3)
  })

  it('returns the same player for a repeated request, and refuses it once that player has connected', async () => {
    const created = await createSession()
    const requestId = crypto.randomUUID()
    const first = await joinSession(created.sessionId, requestId)
    expect(await joinSession(created.sessionId, requestId)).toEqual(first)

    await (await connectAs(first.sessionId, first.credential)).nextViewAfter(0)
    const again = await postJoin(created.sessionId, requestId)
    expect(again.status).toBe(409)
    expect(await again.json()).toEqual({ error: 'used' })
  })

  it('tells connected players about the new player within one second', async () => {
    const created = await createSession()
    const owner = await connectAs(created.sessionId, created.credential)
    const before = (await owner.nextViewAfter(0)).revision

    const started = Date.now()
    await joinSession(created.sessionId)
    const view = await owner.nextViewAfter(before)
    expect(Date.now() - started).toBeLessThan(LIVE_UPDATE_LIMIT_MS)
    expect(view.players).toHaveLength(2)
    expect(view.players[1]?.connected).toBe(false)
  })

  // Scenario 9: ended sessions.
  it('refuses to join an ended session with 410', async () => {
    const created = await createSession()
    await runInDurableObject(sessionStub(created.sessionId), async (_instance, state) => {
      const current = (await state.storage.get<SessionState>('state'))!
      await state.storage.put('state', { ...current, phase: 'ended' })
    })
    const res = await postJoin(created.sessionId)
    expect(res.status).toBe(410)
    expect(await res.json()).toEqual({ error: 'ended' })
  })

  it(`refuses a player beyond ${MAX_PLAYERS} with 409 full`, async () => {
    const created = await createSession()
    for (let n = 2; n <= MAX_PLAYERS; n++) await joinSession(created.sessionId)
    const res = await postJoin(created.sessionId)
    expect(res.status).toBe(409)
    expect(await res.json()).toEqual({ error: 'full' })
  })

  it('returns 404 for a session that does not exist, and 400 without a requestId', async () => {
    expect((await postJoin('not-a-session')).status).toBe(404)
    const created = await createSession()
    const res = await SELF.fetch(`${BASE}/api/sessions/${created.sessionId}/join`, {
      method: 'POST',
      body: '{}',
    })
    expect(res.status).toBe(400)
  })
})
