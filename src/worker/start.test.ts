import { env, runDurableObjectAlarm, runInDurableObject } from 'cloudflare:test'
import { afterEach, describe, expect, it } from 'vitest'
import { expiresAt, type SessionState } from '../game/session.ts'
import { closeAllSockets, connectAs, createSession, joinSession } from './test-helpers.ts'

// Ticket 05: the session owner starts a round from the lobby.

afterEach(closeAllSockets)

// A session with the owner and (count - 1) more players, all connected.
async function lobbyOf(count: number) {
  const created = await createSession()
  const owner = await connectAs(created.sessionId, created.credential)
  const others = []
  for (let n = 2; n <= count; n++) {
    const joined = await joinSession(created.sessionId)
    others.push(await connectAs(joined.sessionId, joined.credential))
  }
  // Wait until the owner has seen everyone connect.
  let view = await owner.nextViewAfter(-1)
  while (view.players.filter((p) => p.connected).length < count) {
    view = await owner.nextViewAfter(view.revision)
  }
  return { owner, others, revision: view.revision }
}

describe('startRound', () => {
  // Scenario 16.
  it('moves every connected player to the countdown, with a server deadline', async () => {
    const { owner, others, revision } = await lobbyOf(3)
    owner.send({ type: 'startRound', expectedRevision: revision })
    for (const socket of [owner, ...others]) {
      const view = await socket.nextViewAfter(revision)
      expect(view).toMatchObject({ phase: 'countdown', roundNumber: 1 })
      expect(view.countdownEndsAt).toBeGreaterThan(Date.now())
    }
  })

  it('starts only one round from a double tap', async () => {
    const { owner, revision } = await lobbyOf(3)
    owner.send({ type: 'startRound', expectedRevision: revision })
    owner.send({ type: 'startRound', expectedRevision: revision })
    expect(await owner.nextRejection(0)).toEqual({ intent: 'startRound', reason: 'stale' })
    const countdowns = owner.views.filter((v) => v.phase === 'countdown')
    expect(new Set(countdowns.map((v) => v.roundNumber))).toEqual(new Set([1]))
  })

  // Scenario 2.
  it('refuses a start with fewer than three connected players', async () => {
    const { owner, revision } = await lobbyOf(2)
    owner.send({ type: 'startRound', expectedRevision: revision })
    expect(await owner.nextRejection(0)).toEqual({
      intent: 'startRound',
      reason: 'not-enough-players',
    })
    expect(owner.views.at(-1)?.phase).toBe('lobby')
  })

  // Scenario 3.
  it('refuses a start from a player who is not the session owner', async () => {
    const { others, revision } = await lobbyOf(3)
    const player = others[0]!
    player.send({ type: 'startRound', expectedRevision: revision })
    expect(await player.nextRejection(0)).toEqual({ intent: 'startRound', reason: 'not-owner' })
    expect(player.views.at(-1)?.phase).toBe('lobby')
  })
})

describe('round set-up (ticket 08)', () => {
  it('stores a round from the bundled item bank, and sends players none of it', async () => {
    const { owner, others, revision } = await lobbyOf(3)
    owner.send({ type: 'startRound', expectedRevision: revision })
    const view = await owner.nextViewAfter(revision)

    const stub = env.SESSION.get(env.SESSION.idFromString(view.sessionId))
    const state = await runInDurableObject(stub, async (_instance, ctx) =>
      ctx.storage.get<SessionState>('state'),
    )
    const round = state!.round!
    expect(round.items).toHaveLength(5)
    expect(round.speakingOrder.slice().sort()).toEqual(view.players.map((p) => p.id).sort())
    expect(round.participants).toContain(round.guesserId)

    for (const socket of [owner, ...others]) {
      const sent = await socket.nextViewAfter(revision)
      // Handles are random "Adjective Animal" names, and can share a word with an item ("Gentle
      // Octopus" and the item Octopus), so leave them out of the item check.
      const payload = JSON.stringify({
        ...sent,
        players: sent.players.map((p) => ({ ...p, handle: '' })),
      })
      for (const item of round.items) expect(payload).not.toContain(item)
      // Ticket 09, Scenario 15: no guesser or weighting data.
      expect(payload).not.toMatch(/guesser|boosted|weight|chance/i)
    }
  })
})

describe('end of the countdown (ticket 10)', () => {
  // Scenario 8.
  it('moves to clues at the alarm, sending each participant what their role allows', async () => {
    const { owner, others, revision } = await lobbyOf(3)
    owner.send({ type: 'startRound', expectedRevision: revision })
    const countdown = await owner.nextViewAfter(revision)
    const stub = env.SESSION.get(env.SESSION.idFromString(countdown.sessionId))

    // A player who joins during the countdown waits.
    const late = await joinSession(countdown.sessionId)
    const lateSocket = await connectAs(late.sessionId, late.credential)
    await lateSocket.nextViewAfter(-1)

    // An alarm that fires early changes nothing and waits for the deadline.
    expect(await runDurableObjectAlarm(stub)).toBe(true)
    expect(owner.views.at(-1)?.phase).toBe('countdown')

    // Bring the deadline forward to now, as if the three seconds had passed.
    await runInDurableObject(stub, async (_instance, ctx) => {
      const current = (await ctx.storage.get<SessionState>('state'))!
      await ctx.storage.put('state', { ...current, countdownEndsAt: Date.now() - 1 })
    })
    expect(await runDurableObjectAlarm(stub)).toBe(true)
    const state = await runInDurableObject(stub, async (_instance, ctx) =>
      ctx.storage.get<SessionState>('state'),
    )
    const round = state!.round!
    expect(state!.usedItemSetIds).toEqual([round.itemSetId])

    for (const socket of [owner, ...others]) {
      let view = socket.views.at(-1)!
      while (view.phase !== 'clues') view = await socket.nextViewAfter(view.revision)
      const isGuesser = round.guesserId === view.you
      expect(view.round).toEqual({
        number: 1,
        items: round.items,
        speakingOrder: round.speakingOrder,
        role: isGuesser ? 'guesser' : 'insider',
        targetIndex: isGuesser ? null : round.targetIndex,
        selectedPlayerId: null,
        selectedItemIndex: null,
        confirmed: false,
        confirmedCount: null,
        left: [],
      })
    }
    let lateView = lateSocket.views.at(-1)!
    while (lateView.phase !== 'clues') lateView = await lateSocket.nextViewAfter(lateView.revision)
    expect(lateView.round).toBeNull()
    expect(lateView.inRound).toBe(false)

    // Nothing left to do: the only alarm left is the session's expiry (ticket 21).
    const alarm = await runInDurableObject(stub, async (_instance, ctx) => ctx.storage.getAlarm())
    expect(alarm).toBe(expiresAt(state!))
  })
})
