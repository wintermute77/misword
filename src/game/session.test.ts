import { describe, expect, it } from 'vitest'
import { SessionView } from '../shared/protocol.ts'
import { ADJECTIVES, ANIMALS, MAX_HANDLE_LENGTH, generateIdentity } from './identity.ts'
import { projectFor } from './projection.ts'
import { connect, createSession, disconnect, isConnected } from './session.ts'

// A repeatable stand-in for Math.random.
function seeded(seed: number): () => number {
  let s = seed
  return () => {
    s = (s * 1103515245 + 12345) % 2 ** 31
    return s / 2 ** 31
  }
}

const owner = { id: 'p1', handle: 'Bemused Panda', icon: '🐼' }
const fresh = () => createSession({ sessionId: 's1', code: '0042', owner, now: 1000 })

describe('generateIdentity', () => {
  it('fits every adjective and animal pair within the handle limit', () => {
    const longest =
      Math.max(...ADJECTIVES.map((a) => a.length)) +
      1 +
      Math.max(...ANIMALS.map((a) => a.name.length))
    expect(longest).toBeLessThanOrEqual(MAX_HANDLE_LENGTH)
  })

  it("uses the handle's animal emoji as the icon", () => {
    const { handle, icon } = generateIdentity(seeded(1))
    const animal = ANIMALS.find((a) => handle.endsWith(` ${a.name}`))
    expect(animal?.emoji).toBe(icon)
  })

  it('never repeats a taken handle, ignoring case, even when nearly all are taken', () => {
    const all = ADJECTIVES.flatMap((adj) => ANIMALS.map((a) => `${adj} ${a.name}`))
    const free = all.pop()!
    const identity = generateIdentity(
      seeded(2),
      all.map((h) => h.toUpperCase()),
    )
    expect(identity.handle).toBe(free)
  })

  it('throws when every handle is taken', () => {
    const all = ADJECTIVES.flatMap((adj) => ANIMALS.map((a) => `${adj} ${a.name}`))
    expect(() => generateIdentity(seeded(3), all)).toThrow()
  })
})

describe('session state', () => {
  it('starts in the lobby with the creator as owner, on a score of zero', () => {
    const state = fresh()
    expect(state.phase).toBe('lobby')
    expect(state.ownerId).toBe('p1')
    expect(state.players).toEqual([{ ...owner, score: 0, joinedAt: 1000 }])
  })

  it('tracks several connections per player, and bumps the revision on each change', () => {
    let state = fresh()
    state = connect(state, { connectionId: 'c1', playerId: 'p1' })
    state = connect(state, { connectionId: 'c2', playerId: 'p1' })
    state = disconnect(state, 'c1')
    expect(state.revision).toBe(3)
    expect(isConnected(state, 'p1')).toBe(true)
    state = disconnect(state, 'c2')
    expect(isConnected(state, 'p1')).toBe(false)
  })

  it('ignores connections for unknown players, repeated connects and unknown disconnects', () => {
    const state = connect(fresh(), { connectionId: 'c1', playerId: 'p1' })
    expect(connect(state, { connectionId: 'c9', playerId: 'nobody' })).toBe(state)
    expect(connect(state, { connectionId: 'c1', playerId: 'p1' })).toBe(state)
    expect(disconnect(state, 'zzz')).toBe(state)
  })
})

describe('projectFor', () => {
  const state = connect(fresh(), { connectionId: 'c1', playerId: 'p1' })

  it("gives the viewer's ID, the code, and each player's public details", () => {
    const view = projectFor(state, 'p1')
    expect(view.you).toBe('p1')
    expect(view.code).toBe('0042')
    expect(view.players).toEqual([
      { id: 'p1', handle: 'Bemused Panda', icon: '🐼', score: 0, isOwner: true, connected: true },
    ])
  })

  it('contains nothing beyond the declared view type', () => {
    // Parsing strips unknown keys, so equality proves there are none.
    const view = projectFor(state, 'p1')
    expect(view).toEqual(SessionView.parse(view))
  })
})
