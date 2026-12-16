import { env, runDurableObjectAlarm, runInDurableObject } from 'cloudflare:test'
import { afterEach, describe, expect, it } from 'vitest'
import type { SessionState } from '../game/session.ts'
import { CLOSE_INVALID_CREDENTIAL, CLOSE_LEFT, type SessionView } from '../shared/protocol.ts'
import { closeAllSockets, connectAs, createSession, joinSession, postJoin } from './test-helpers.ts'

// Ticket 11: provisional choices and End clues, over real sockets.

afterEach(closeAllSockets)

type Socket = Awaited<ReturnType<typeof connectAs>>

async function latest(socket: Socket, until: (v: SessionView) => boolean) {
  let view = socket.views.at(-1) ?? (await socket.nextViewAfter(-1))
  while (!until(view)) view = await socket.nextViewAfter(view.revision)
  return view
}

// Three players in round 1's clue phase. sockets[0] is the session owner.
async function inClues() {
  const created = await createSession()
  const sockets = [await connectAs(created.sessionId, created.credential)]
  for (let n = 0; n < 2; n++) {
    const joined = await joinSession(created.sessionId)
    sockets.push(await connectAs(joined.sessionId, joined.credential))
  }
  const lobby = await latest(sockets[0]!, (v) => v.players.filter((p) => p.connected).length === 3)
  sockets[0]!.send({ type: 'startRound', expectedRevision: lobby.revision })
  await latest(sockets[0]!, (v) => v.phase === 'countdown')
  const stub = env.SESSION.get(env.SESSION.idFromString(created.sessionId))
  await runInDurableObject(stub, async (_instance, ctx) => {
    const current = (await ctx.storage.get<SessionState>('state'))!
    await ctx.storage.put('state', { ...current, countdownEndsAt: Date.now() - 1 })
  })
  await runDurableObjectAlarm(stub)
  const views = await Promise.all(sockets.map((s) => latest(s, (v) => v.phase === 'clues')))
  const guesser = sockets[views.findIndex((v) => v.round!.role === 'guesser')]!
  const insiders = sockets.filter((s) => s !== guesser)
  const idOf = (s: Socket) => views[sockets.indexOf(s)]!.you
  return { sockets, views, guesser, insiders, idOf }
}

async function inVoting() {
  const round = await inClues()
  round.sockets[0]!.send({ type: 'endClues', round: 1 })
  await Promise.all(round.sockets.map((s) => latest(s, (v) => v.phase === 'voting')))
  return round
}
const confirm = (socket: Socket, choice: { playerId?: string; index?: number }) => {
  const requestId = crypto.randomUUID()
  socket.send({ type: 'confirmChoice', requestId, round: 1, ...choice })
  return socket.replyTo(requestId)
}

describe('provisional choices', () => {
  // Scenarios 4, 5 and 9.
  it('records each choice and tells only the chooser', async () => {
    const { guesser, insiders, idOf } = await inClues()
    const [a, b] = insiders as [Socket, Socket]
    const before = b.views.at(-1)!.revision

    a.send({ type: 'chooseSuspect', round: 1, playerId: idOf(guesser) })
    const mine = await latest(a, (v) => v.round?.selectedPlayerId === idOf(guesser))
    expect(mine.round?.selectedItemIndex).toBeNull()

    guesser.send({ type: 'chooseItem', round: 1, index: 3 })
    expect(
      (await latest(guesser, (v) => v.round?.selectedItemIndex === 3)).round?.selectedPlayerId,
    ).toBeNull()

    // The other insider heard about neither choice.
    expect(b.views.filter((v) => v.revision > before)).toEqual([])
  })

  // Scenarios 6–8.
  it('refuses a self-vote and the wrong kind of choice, with a fresh snapshot', async () => {
    const { guesser, insiders, idOf } = await inClues()
    const [a] = insiders as [Socket]
    a.send({ type: 'chooseSuspect', round: 1, playerId: idOf(a) })
    expect(await a.nextRejection(0)).toEqual({ intent: 'chooseSuspect', reason: 'self' })
    a.send({ type: 'chooseItem', round: 1, index: 0 })
    expect(await a.nextRejection(1)).toEqual({ intent: 'chooseItem', reason: 'wrong-role' })
    guesser.send({ type: 'chooseSuspect', round: 1, playerId: idOf(a) })
    expect(await guesser.nextRejection(0)).toEqual({
      intent: 'chooseSuspect',
      reason: 'wrong-role',
    })
  })
})

describe('End clues', () => {
  // Scenarios 10, 11 and 26.
  it('moves everyone to voting with their own choice kept, from the session owner only', async () => {
    const { sockets, guesser, insiders, idOf } = await inClues()
    const owner = sockets[0]!
    const other = sockets.find((s) => s !== owner)!
    guesser.send({ type: 'chooseItem', round: 1, index: 2 })
    await latest(guesser, (v) => v.round?.selectedItemIndex === 2)
    const [a] = insiders as [Socket]
    a.send({ type: 'chooseSuspect', round: 1, playerId: idOf(guesser) })
    await latest(a, (v) => v.round?.selectedPlayerId === idOf(guesser))

    other.send({ type: 'endClues', round: 1 })
    expect(await other.nextRejection(0)).toEqual({ intent: 'endClues', reason: 'not-owner' })

    owner.send({ type: 'endClues', round: 1 })
    const views = await Promise.all(sockets.map((s) => latest(s, (v) => v.phase === 'voting')))
    expect(views[sockets.indexOf(guesser)]!.round?.selectedItemIndex).toBe(2)
    expect(views[sockets.indexOf(a)]!.round?.selectedPlayerId).toBe(idOf(guesser))
  })
})

describe('confirming (ticket 12)', () => {
  // Scenarios 1, 2, 12 and 13.
  it('locks a confirmed choice, and tells only confirmed players the count', async () => {
    const { guesser, insiders, idOf } = await inVoting()
    const [a, b] = insiders as [Socket, Socket]
    const before = b.views.at(-1)!.revision

    expect(await confirm(guesser, { index: 1 })).toBe('accepted')
    // The snapshot arrives before the reply, so the choice already shows as locked.
    expect(guesser.views.at(-1)!.round).toMatchObject({
      selectedItemIndex: 1,
      confirmed: true,
      confirmedCount: 1,
    })
    expect(await confirm(a, { playerId: idOf(guesser) })).toBe('accepted')
    await latest(guesser, (v) => v.round?.confirmedCount === 2)
    expect(a.views.at(-1)!.round).toMatchObject({ confirmed: true, confirmedCount: 2 })

    // The player still voting heard nothing.
    expect(b.views.filter((v) => v.revision > before)).toEqual([])

    // Scenarios 6 and 7.
    expect(await confirm(guesser, { index: 1 })).toBe('accepted')
    expect(await confirm(guesser, { index: 3 })).toBe('confirmed')
    expect(await confirm(b, {})).toBe('no-choice')
  })

  // Scenarios 9, 10 and 25: two final confirmations at once close voting exactly once.
  it('closes voting once when the last two confirm at the same moment', async () => {
    const { sockets, guesser, insiders, idOf } = await inVoting()
    const [a, b] = insiders as [Socket, Socket]
    expect(await confirm(guesser, { index: 0 })).toBe('accepted')
    const replies = await Promise.all([
      confirm(a, { playerId: idOf(guesser) }),
      confirm(b, { playerId: idOf(a) }),
    ])
    expect(replies).toEqual(['accepted', 'accepted'])
    for (const socket of sockets) {
      await latest(socket, (v) => v.phase === 'interRound')
      const revisions = new Set(
        socket.views.filter((v) => v.phase === 'interRound').map((v) => v.revision),
      )
      expect(revisions.size).toBe(1)
    }
    // Ticket 13, Scenario 15: everyone receives the same scored result.
    const results = sockets.map((s) => s.views.at(-1)!.result)
    expect(results[0]).toMatchObject({ voided: false, guesserId: idOf(guesser) })
    for (const result of results) expect(result).toEqual(results[0])
    const stub = env.SESSION.get(env.SESSION.idFromString(sockets[0]!.views.at(-1)!.sessionId))
    const state = await runInDurableObject(stub, async (_instance, ctx) =>
      ctx.storage.get<SessionState>('state'),
    )
    expect(state!.round!.confirmed.slice().sort()).toEqual(
      state!.round!.participants.slice().sort(),
    )
  })

  // Ticket 14, Scenarios 8, 9 and 26.
  it('takes everyone back to the lobby from the session owner only, keeping totals', async () => {
    const { sockets, guesser, insiders, idOf } = await inVoting()
    const [a, b] = insiders as [Socket, Socket]
    await confirm(guesser, { index: 0 })
    await confirm(a, { playerId: idOf(guesser) })
    await confirm(b, { playerId: idOf(guesser) })
    const between = await latest(sockets[0]!, (v) => v.phase === 'interRound')
    expect(between.leaderboard).toHaveLength(3)

    const other = sockets[1]!
    other.send({ type: 'returnToLobby', expectedRevision: between.revision })
    expect(await other.nextRejection(0)).toEqual({ intent: 'returnToLobby', reason: 'not-owner' })

    sockets[0]!.send({ type: 'returnToLobby', expectedRevision: between.revision })
    const lobbies = await Promise.all(sockets.map((s) => latest(s, (v) => v.phase === 'lobby')))
    for (const lobby of lobbies) {
      expect(lobby.players.map((p) => p.score)).toEqual(between.players.map((p) => p.score))
      expect(lobby.leaderboard).toBeNull()
    }

    // Ticket 17, Scenarios 2 and 4: a repeat is refused as stale, and once in the lobby the
    // action is out of its phase.
    sockets[0]!.send({ type: 'returnToLobby', expectedRevision: between.revision })
    expect(await sockets[0]!.nextRejection(0)).toEqual({ intent: 'returnToLobby', reason: 'stale' })
    sockets[0]!.send({ type: 'returnToLobby', expectedRevision: lobbies[0]!.revision })
    expect(await sockets[0]!.nextRejection(1)).toEqual({
      intent: 'returnToLobby',
      reason: 'wrong-phase',
    })
  })
})

describe('Leave session (ticket 15)', () => {
  it('lets a waiting player leave: their sockets close and their credential stops working', async () => {
    const { sockets, insiders, guesser, idOf } = await inClues()
    const sessionId = sockets[0]!.views.at(-1)!.sessionId
    const late = await joinSession(sessionId)
    const socket = await connectAs(sessionId, late.credential)
    const waiting = await latest(socket, (v) => v.players.some((p) => p.id === v.you))
    expect(waiting).toMatchObject({ inRound: false, round: null })

    // Ticket 18: another player's private choice raises the revision without telling the waiting
    // player, and the leave still goes through.
    insiders[0]!.send({ type: 'chooseSuspect', round: 1, playerId: idOf(guesser) })
    await latest(insiders[0]!, (v) => v.round?.selectedPlayerId === idOf(guesser))
    socket.send({ type: 'leaveSession' })
    expect(await socket.closed()).toBe(CLOSE_LEFT)
    const owner = await latest(sockets[0]!, (v) => !v.players.some((p) => p.id === waiting.you))
    expect(owner.players).toHaveLength(3)

    const again = await connectAs(sessionId, late.credential)
    expect(await again.closed()).toBe(CLOSE_INVALID_CREDENTIAL)
  })

  // Ticket 19, Scenarios 4 and 12: the session owner leaves mid-round as the guesser or not.
  it('passes ownership on when the session owner leaves mid-round', async () => {
    const { sockets, views, guesser } = await inClues()
    sockets[0]!.send({ type: 'leaveSession' })
    expect(await sockets[0]!.closed()).toBe(CLOSE_LEFT)
    const next = await latest(sockets[1]!, (v) => !v.players.some((p) => p.id === views[0]!.you))
    expect(next.players.find((p) => p.isOwner)?.id).toBe(views[1]!.you)
    // The round goes on unless the session owner was its guesser.
    expect(next.phase).toBe(guesser === sockets[0] ? 'interRound' : 'clues')
  })

  // Ticket 19, Scenario 9.
  it('lets a player who left join again as a new player on 0', async () => {
    const created = await createSession()
    const joined = await joinSession(created.sessionId)
    const socket = await connectAs(created.sessionId, joined.credential)
    await latest(socket, () => true)
    socket.send({ type: 'leaveSession' })
    expect(await socket.closed()).toBe(CLOSE_LEFT)
    const again = await joinSession(created.sessionId)
    expect(again.playerId).not.toBe(joined.playerId)
    const view = await latest(await connectAs(created.sessionId, again.credential), () => true)
    expect(view.players.find((p) => p.id === again.playerId)).toMatchObject({ score: 0 })
  })
})

describe('close voting early and void (ticket 18)', () => {
  // Scenarios 1, 3 and 12.
  it('closes voting early for everyone, counting only confirmed votes', async () => {
    const { sockets, guesser, insiders, idOf } = await inVoting()
    await confirm(insiders[0]!, { playerId: idOf(guesser) })
    insiders[1]!.send({ type: 'chooseSuspect', round: 1, playerId: idOf(guesser) })
    sockets[1]!.send({ type: 'closeVotingEarly', round: 1 })
    expect(await sockets[1]!.nextRejection(0)).toEqual({
      intent: 'closeVotingEarly',
      reason: 'not-owner',
    })
    sockets[0]!.send({ type: 'closeVotingEarly', round: 1 })
    const views = await Promise.all(sockets.map((s) => latest(s, (v) => v.phase === 'interRound')))
    for (const view of views) {
      expect(view.result).toMatchObject({ voided: true, voidedBy: 'votes', items: null })
    }
  })

  // Scenarios 4, 7, 10 and 13–16.
  it('voids a round in progress, and the latest result exactly once', async () => {
    const { sockets, guesser, insiders, idOf } = await inVoting()
    for (const insider of insiders) await confirm(insider, { playerId: idOf(guesser) })
    await confirm(guesser, { index: 0 })
    const scored = await latest(sockets[0]!, (v) => v.phase === 'interRound')
    expect(scored.players.some((p) => p.score !== 0)).toBe(true)

    sockets[0]!.send({ type: 'voidRound', round: 1 })
    sockets[0]!.send({ type: 'voidRound', round: 1 })
    expect(await sockets[0]!.nextRejection(0)).toEqual({
      intent: 'voidRound',
      reason: 'wrong-phase',
    })
    const views = await Promise.all(
      sockets.map((s) => latest(s, (v) => v.result?.voidedBy === 'owner')),
    )
    for (const view of views) {
      expect(view.players.map((p) => p.score)).toEqual([0, 0, 0])
      expect(view.result!.items).not.toBeNull()
      expect(view.leaderboard!.every((e) => e.roundChange === 0)).toBe(true)
    }
  })

  it('voids a round during the clue phase with no secrets', async () => {
    const { sockets } = await inClues()
    sockets[0]!.send({ type: 'voidRound', round: 1 })
    const views = await Promise.all(sockets.map((s) => latest(s, (v) => v.phase === 'interRound')))
    for (const view of views) {
      expect(view.result).toMatchObject({ voidedBy: 'owner', items: null, guesserId: null })
    }
  })
})

describe('session ownership (ticket 19)', () => {
  // Scenarios 10 and 24.
  it('transfers ownership to a connected player, for everyone to see', async () => {
    const created = await createSession()
    const owner = await connectAs(created.sessionId, created.credential)
    const joined = await joinSession(created.sessionId)
    const other = await connectAs(created.sessionId, joined.credential)
    const lobby = await latest(owner, (v) => v.players.filter((p) => p.connected).length === 2)
    owner.send({ type: 'transferOwnership', playerId: 'nobody', expectedRevision: lobby.revision })
    expect(await owner.nextRejection(0)).toEqual({
      intent: 'transferOwnership',
      reason: 'not-eligible',
    })
    owner.send({
      type: 'transferOwnership',
      playerId: joined.playerId,
      expectedRevision: lobby.revision,
    })
    const theirs = await latest(
      other,
      (v) => v.players.find((p) => p.isOwner)?.id === joined.playerId,
    )
    expect(theirs.actions).toContain('transferOwnership')
    const mine = await latest(
      owner,
      (v) => v.players.find((p) => p.isOwner)?.id === joined.playerId,
    )
    expect(mine.actions).not.toContain('transferOwnership')
  })

  // Scenario 13.
  it('passes ownership on when the grace period for a disconnected owner runs out', async () => {
    const created = await createSession()
    const owner = await connectAs(created.sessionId, created.credential)
    const joined = await joinSession(created.sessionId)
    const other = await connectAs(created.sessionId, joined.credential)
    await latest(other, (v) => v.players.filter((p) => p.connected).length === 2)
    owner.ws.close()
    await latest(other, (v) => v.players.filter((p) => p.connected).length === 1)
    const stub = env.SESSION.get(env.SESSION.idFromString(created.sessionId))
    const away = await runInDurableObject(stub, async (_instance, ctx) => {
      const current = (await ctx.storage.get<SessionState>('state'))!
      const players = current.players.map((p) =>
        p.id === current.ownerId ? { ...p, awaySince: Date.now() - 61_000 } : p,
      )
      await ctx.storage.put('state', { ...current, players })
      return current.players.find((p) => p.id === current.ownerId)!.awaySince
    })
    expect(away).not.toBeNull()
    await runDurableObjectAlarm(stub)
    const view = await latest(
      other,
      (v) => v.players.find((p) => p.isOwner)?.id === joined.playerId,
    )
    expect(view.players.find((p) => p.id === created.playerId)!.isOwner).toBe(false)
  })
})

describe('ending the session (ticket 20)', () => {
  // Scenarios 1, 7 and 10.
  it('sends every player the final leaderboard, and nothing to anyone else', async () => {
    const created = await createSession()
    const owner = await connectAs(created.sessionId, created.credential)
    const joined = await joinSession(created.sessionId)
    const other = await connectAs(created.sessionId, joined.credential)
    const lobby = await latest(owner, (v) => v.players.filter((p) => p.connected).length === 2)
    other.send({ type: 'endSession', expectedRevision: lobby.revision })
    expect(await other.nextRejection(0)).toEqual({ intent: 'endSession', reason: 'not-owner' })
    owner.send({ type: 'endSession', expectedRevision: lobby.revision })
    for (const socket of [owner, other]) {
      const view = await latest(socket, (v) => v.phase === 'ended')
      expect(view.final).toEqual({ winnerIds: [], roundsScored: 0 })
      expect(view.leaderboard).toHaveLength(2)
    }
    const stranger = await connectAs(created.sessionId, 'not-a-credential')
    expect(await stranger.closed()).toBe(CLOSE_INVALID_CREDENTIAL)
    expect(stranger.views).toEqual([])
    expect((await postJoin(created.sessionId)).status).toBe(410)
  })
})

describe('recovery and expiry (ticket 21)', () => {
  const stubOf = (sessionId: string) => env.SESSION.get(env.SESSION.idFromString(sessionId))
  // Moves a stored time back, as if that much time had passed.
  const rewind = (sessionId: string, change: (state: SessionState) => SessionState) =>
    runInDurableObject(stubOf(sessionId), async (_instance, ctx) => {
      await ctx.storage.put('state', change((await ctx.storage.get<SessionState>('state'))!))
    })

  // Scenarios 5 and 8.
  it('voids the round when the guesser stays away for 2 minutes', async () => {
    const { views, guesser, insiders, idOf } = await inClues()
    guesser.ws.close()
    const watcher = insiders[0]!
    const still = await latest(watcher, (v) => v.players.some((p) => !p.connected))
    expect(still.phase).toBe('clues')
    const sessionId = views[0]!.sessionId
    await rewind(sessionId, (state) => ({
      ...state,
      players: state.players.map((p) =>
        p.id === idOf(guesser) ? { ...p, awaySince: Date.now() - 121_000 } : p,
      ),
    }))
    await runDurableObjectAlarm(stubOf(sessionId))
    const voided = await latest(watcher, (v) => v.phase === 'interRound')
    expect(voided.result!.voidedBy).toBe('disconnection')
  })

  // Scenario 11.
  it('keeps a session with nobody connected for players to resume', async () => {
    const created = await createSession()
    const first = await connectAs(created.sessionId, created.credential)
    const before = await latest(first, (v) => v.players.length === 1)
    first.ws.close()
    const again = await connectAs(created.sessionId, created.credential)
    const after = await latest(again, (v) => v.players[0]!.connected)
    expect(after.you).toBe(before.you)
    expect(after.players[0]!.handle).toBe(before.players[0]!.handle)
  })

  // Scenarios 10, 12 and 13.
  it('expires an idle session: closes its sockets, refuses its credentials and frees its code', async () => {
    const created = await createSession()
    const socket = await connectAs(created.sessionId, created.credential)
    await latest(socket, (v) => v.players.length === 1)
    await rewind(created.sessionId, (state) => ({
      ...state,
      lastActivityAt: Date.now() - 25 * 60 * 60 * 1000,
    }))
    await runDurableObjectAlarm(stubOf(created.sessionId))
    expect(await socket.closed()).toBe(CLOSE_INVALID_CREDENTIAL)
    const again = await connectAs(created.sessionId, created.credential)
    expect(await again.closed()).toBe(CLOSE_INVALID_CREDENTIAL)
    expect((await postJoin(created.sessionId)).status).toBe(404)
    expect(await env.REGISTRY.getByName('registry').lookup(created.code)).toBeNull()
  })

  // Scenario 21: a link to an ID no session can have.
  it('closes a socket to an impossible session ID as an invalid credential', async () => {
    const socket = await connectAs('f'.repeat(64), 'anything')
    expect(await socket.closed()).toBe(CLOSE_INVALID_CREDENTIAL)
  })

  it('expires an ended session after an hour', async () => {
    const created = await createSession()
    const socket = await connectAs(created.sessionId, created.credential)
    const lobby = await latest(socket, (v) => v.players.length === 1)
    socket.send({ type: 'endSession', expectedRevision: lobby.revision })
    await latest(socket, (v) => v.phase === 'ended')
    await rewind(created.sessionId, (state) => ({ ...state, endedAt: Date.now() - 3_600_001 }))
    await runDurableObjectAlarm(stubOf(created.sessionId))
    expect(await socket.closed()).toBe(CLOSE_INVALID_CREDENTIAL)
  })
})
