import { env, runDurableObjectAlarm, runInDurableObject } from 'cloudflare:test'
import { afterEach, describe, expect, it } from 'vitest'
import type { SessionState } from '../game/session.ts'
import type { SessionView } from '../shared/protocol.ts'
import { closeAllSockets, connectAs, createSession, joinSession } from './test-helpers.ts'

// Ticket 11: provisional choices and End clues, over real sockets.

afterEach(closeAllSockets)

type Socket = Awaited<ReturnType<typeof connectAs>>

async function latest(socket: Socket, until: (v: SessionView) => boolean) {
  let view = socket.views.at(-1)!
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
