import { afterEach, describe, expect, it } from 'vitest'
import { closeAllSockets, connectAs, createSession, joinSession } from './test-helpers.ts'

// Ticket 06: a player changes their own handle and icon.

afterEach(closeAllSockets)

async function twoPlayers() {
  const created = await createSession()
  const joined = await joinSession(created.sessionId)
  const owner = await connectAs(created.sessionId, created.credential)
  const other = await connectAs(joined.sessionId, joined.credential)
  let view = await owner.nextViewAfter(-1)
  while (view.players.filter((p) => p.connected).length < 2) {
    view = await owner.nextViewAfter(view.revision)
  }
  return { owner, other, ownerId: created.playerId, otherId: joined.playerId, view }
}

const update = (handle: string, icon = '🦉', extra: object = {}) => ({
  type: 'updateIdentity',
  requestId: crypto.randomUUID(),
  handle,
  icon,
  ...extra,
})

describe('updateIdentity', () => {
  // Scenarios 1 and 12.
  it('accepts a valid change, and every connected player sees it', async () => {
    const { owner, other, ownerId, view } = await twoPlayers()
    const request = update('  Night Owl ')
    owner.send(request)
    expect(await owner.replyTo(request.requestId)).toBe('accepted')
    const seen = await other.nextViewAfter(view.revision)
    expect(seen.players.find((p) => p.id === ownerId)).toMatchObject({
      handle: 'Night Owl',
      icon: '🦉',
    })
  })

  // Scenarios 2–6: each refusal reaches the sender with its requestId.
  it.each([
    ['', '🦉', 'required'],
    ['x'.repeat(21), '🦉', 'too-long'],
    ['Night Owl', '💩', 'unsupported-icon'],
  ])('refuses %j with %s as %s', async (handle, icon, reason) => {
    const { owner } = await twoPlayers()
    const request = update(handle, icon)
    owner.send(request)
    expect(await owner.replyTo(request.requestId)).toBe(reason)
  })

  it("refuses another player's handle, ignoring case", async () => {
    const { owner, other, otherId, view } = await twoPlayers()
    const taken = view.players.find((p) => p.id === otherId)!.handle.toUpperCase()
    const request = update(taken)
    owner.send(request)
    expect(await owner.replyTo(request.requestId)).toBe('taken')
    expect(other.views.at(-1)?.revision).toBe(view.revision)
  })

  // Scenario 9.
  it('changes only the sender, even if the request names another player', async () => {
    const { owner, other, ownerId, otherId, view } = await twoPlayers()
    const request = update('Night Owl', '🦉', { playerId: otherId })
    other.send({ ...request, playerId: ownerId })
    expect(await other.replyTo(request.requestId)).toBe('accepted')
    const seen = await owner.nextViewAfter(view.revision)
    expect(seen.players.find((p) => p.id === otherId)?.handle).toBe('Night Owl')
    expect(seen.players.find((p) => p.id === ownerId)?.handle).toBe(
      view.players.find((p) => p.id === ownerId)?.handle,
    )
  })
})
