import { describe, expect, it } from 'vitest'
import { SessionView } from '../shared/protocol.ts'
import { ADJECTIVES, ANIMALS, MAX_HANDLE_LENGTH, generateIdentity } from './identity.ts'
import { projectFor } from './projection.ts'
import {
  COUNTDOWN_MS,
  MAX_PLAYERS,
  addPlayer,
  eligiblePlayers,
  startRound,
  connect,
  createSession,
  disconnect,
  isConnected,
  type SessionState,
} from './session.ts'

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
    expect(state.players).toEqual([{ ...owner, score: 0, joinedAt: 1000, membership: 'active' }])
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

describe('addPlayer (ticket 04)', () => {
  const newcomer = (n: number) => ({ id: `p${n}`, handle: `Player ${n}`, icon: '🦊' })
  const inPhase = (phase: SessionState['phase']): SessionState => ({ ...fresh(), phase })

  it('adds an active player with a score of zero in the lobby, and bumps the revision', () => {
    const result = addPlayer(fresh(), newcomer(2), 2000)
    if (!result.ok) throw new Error(result.reason)
    expect(result.state.revision).toBe(1)
    expect(result.state.players[1]).toEqual({
      ...newcomer(2),
      score: 0,
      joinedAt: 2000,
      membership: 'active',
    })
  })

  it('adds a waiting player during the countdown, clues and voting phases (Scenario 6)', () => {
    for (const phase of ['countdown', 'clues', 'voting'] as const) {
      const result = addPlayer(inPhase(phase), newcomer(2), 2000)
      expect(result.ok && result.state.players[1]?.membership).toBe('waiting')
    }
    const between = addPlayer(inPhase('interRound'), newcomer(2), 2000)
    expect(between.ok && between.state.players[1]?.membership).toBe('active')
  })

  it('refuses to add a player to an ended session (Scenario 9)', () => {
    expect(addPlayer(inPhase('ended'), newcomer(2), 2000)).toEqual({ ok: false, reason: 'ended' })
  })

  it(`refuses a player beyond ${MAX_PLAYERS}`, () => {
    let state = fresh()
    for (let n = 2; n <= MAX_PLAYERS; n++) {
      const result = addPlayer(state, newcomer(n), 2000)
      if (!result.ok) throw new Error(result.reason)
      state = result.state
    }
    expect(addPlayer(state, newcomer(99), 2000)).toEqual({ ok: false, reason: 'full' })
  })
})

describe('projectFor', () => {
  const state = connect(fresh(), { connectionId: 'c1', playerId: 'p1' })

  it("gives the viewer's ID, the code, and each player's public details", () => {
    const view = projectFor(state, 'p1')
    expect(view.you).toBe('p1')
    expect(view.code).toBe('0042')
    expect(view.players).toEqual([
      {
        id: 'p1',
        membership: 'active',
        handle: 'Bemused Panda',
        icon: '🐼',
        score: 0,
        isOwner: true,
        connected: true,
      },
    ])
    expect(view.roundNumber).toBe(0)
    expect(view.countdownEndsAt).toBeNull()
  })

  // Ticket 05, Scenario 1.
  it('lists active and waiting players, but not departed ones', () => {
    const mixed: SessionState = {
      ...state,
      players: [
        ...state.players,
        {
          id: 'p2',
          handle: 'Waiting Wolf',
          icon: '🐺',
          score: 0,
          joinedAt: 2,
          membership: 'waiting',
        },
        {
          id: 'p3',
          handle: 'Gone Goose',
          icon: '🪿',
          score: 4,
          joinedAt: 3,
          membership: 'departed',
        },
      ],
    }
    expect(projectFor(mixed, 'p1').players.map((p) => p.id)).toEqual(['p1', 'p2'])
  })

  it('contains nothing beyond the declared view type', () => {
    // Parsing strips unknown keys, so equality proves there are none.
    const view = projectFor(state, 'p1')
    expect(view).toEqual(SessionView.parse(view))
  })
})

describe('starting a round (ticket 05)', () => {
  // Owner p1 plus players p2..pN, each with one open connection.
  function lobbyWith(
    count: number,
    membership: SessionState['players'][number]['membership'] = 'active',
  ) {
    let state = connect(fresh(), { connectionId: 'c1', playerId: 'p1' })
    for (let n = 2; n <= count; n++) {
      const added = addPlayer(state, { id: `p${n}`, handle: `Player ${n}`, icon: '🦊' }, n)
      if (!added.ok) throw new Error(added.reason)
      state = connect(added.state, { connectionId: `c${n}`, playerId: `p${n}` })
    }
    return {
      ...state,
      players: state.players.map((p) => (p.id === 'p1' ? p : { ...p, membership })),
    }
  }
  const start = (state: SessionState, playerId = 'p1', expectedRevision = state.revision) =>
    startRound(state, { playerId, expectedRevision }, 10_000)

  // Scenarios 4 and 5.
  it('counts connected active and waiting players, but not disconnected or departed ones', () => {
    expect(eligiblePlayers(lobbyWith(3, 'waiting'))).toHaveLength(3)
    expect(eligiblePlayers(disconnect(lobbyWith(3), 'c3'))).toHaveLength(2)
    expect(eligiblePlayers(lobbyWith(3, 'departed'))).toHaveLength(1)
  })

  it('moves to the countdown with a server deadline, and bumps the round and revision', () => {
    const state = lobbyWith(3)
    const result = start(state)
    if (!result.ok) throw new Error(result.reason)
    expect(result.state).toMatchObject({
      phase: 'countdown',
      roundNumber: 1,
      countdownEndsAt: 10_000 + COUNTDOWN_MS,
      revision: state.revision + 1,
    })
  })

  // Scenario 2.
  it('refuses to start with fewer than three connected players', () => {
    expect(start(lobbyWith(2))).toEqual({ ok: false, reason: 'not-enough-players' })
    expect(start(disconnect(lobbyWith(3), 'c2'))).toEqual({
      ok: false,
      reason: 'not-enough-players',
    })
  })

  // Scenario 3.
  it('refuses a start from a player who is not the session owner', () => {
    expect(start(lobbyWith(3), 'p2')).toEqual({ ok: false, reason: 'not-owner' })
  })

  it('refuses a repeated start, so a double tap starts one round', () => {
    const state = lobbyWith(3)
    const first = start(state)
    if (!first.ok) throw new Error(first.reason)
    expect(start(first.state, 'p1', state.revision)).toEqual({ ok: false, reason: 'stale' })
    expect(start(first.state)).toEqual({ ok: false, reason: 'wrong-phase' })
  })
})
