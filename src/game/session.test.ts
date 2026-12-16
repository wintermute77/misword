import { describe, expect, it } from 'vitest'
import { SessionView } from '../shared/protocol.ts'
import { ADJECTIVES, ANIMALS, MAX_HANDLE_LENGTH, generateIdentity } from './identity.ts'
import { parseItemBank } from './items.ts'
import { projectFor } from './projection.ts'
import {
  COUNTDOWN_MS,
  MAX_PLAYERS,
  addPlayer,
  eligiblePlayers,
  leaveSession,
  returnToLobby,
  chooseItem,
  chooseSuspect,
  closeVoting,
  confirmChoice,
  endClues,
  endCountdown,
  nextDeadline,
  expiresAt,
  startRound,
  updateIdentity,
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
const BANK = parseItemBank(
  'category,difficulty,item_1,item_2,item_3,item_4,item_5\n' +
    'Mixed,easy,Candle,Lighthouse,Campfire,Torch,Sun\n' +
    'Food,easy,Popcorn,Honey,Peanut Butter,Caramel,Marshmallow\n',
)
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

  // Every generated pair, as players whose icons match their handles.
  const everyPair = () =>
    ADJECTIVES.flatMap((adj) => ANIMALS.map((a) => ({ handle: `${adj} ${a.name}`, icon: a.emoji })))

  it('never repeats a taken handle, ignoring case, even when nearly all are taken', () => {
    const all = everyPair()
    const free = all.pop()!
    const identity = generateIdentity(
      seeded(2),
      all.map((p) => ({ ...p, handle: p.handle.toUpperCase() })),
    )
    expect(identity.handle).toBe(free.handle)
  })

  it('throws when every handle is taken', () => {
    expect(() => generateIdentity(seeded(3), everyPair())).toThrow()
  })

  // Feedback ticket 06: generated handles avoid words already in use in the session.
  const wordsOf = (handle: string) => handle.split(' ')

  it('avoids every adjective and animal already in use (Scenarios 1 and 2)', () => {
    const players = [
      { handle: 'Bemused Panda', icon: '🐼' },
      { handle: 'Curious Fox', icon: '🦊' },
      { handle: 'Dapper Owl', icon: '🦉' },
    ]
    for (let seed = 1; seed <= 200; seed++) {
      const [adjective, animal] = wordsOf(generateIdentity(seeded(seed), players).handle)
      expect(['Bemused', 'Curious', 'Dapper']).not.toContain(adjective)
      expect(['Panda', 'Fox', 'Owl']).not.toContain(animal)
    }
  })

  it('treats words in a chosen handle as in use, ignoring case', () => {
    const players = [{ handle: 'the sleepy otter', icon: '🦦' }]
    for (let seed = 1; seed <= 200; seed++) {
      const [adjective, animal] = wordsOf(generateIdentity(seeded(seed), players).handle)
      expect(adjective).not.toBe('Sleepy')
      expect(animal).not.toBe('Otter')
    }
  })

  it("avoids the animal of a renamed player's icon (Scenario 4)", () => {
    const players = [{ handle: 'Dave', icon: '🐸' }]
    for (let seed = 1; seed <= 200; seed++) {
      expect(generateIdentity(seeded(seed), players).icon).not.toBe('🐸')
    }
  })

  it('repeats words only from a list with none left unused (Scenario 5)', () => {
    // Every animal is in use, but only the first adjective.
    const players = ANIMALS.map((a, i) => ({
      handle: i === 0 ? `${ADJECTIVES[0]} ${a.name}` : a.name,
      icon: a.emoji,
    }))
    for (let seed = 1; seed <= 200; seed++) {
      const [adjective] = wordsOf(generateIdentity(seeded(seed), players).handle)
      expect(adjective).not.toBe(ADJECTIVES[0])
    }
  })

  it('still generates a handle when both lists are used up (Scenario 5)', () => {
    const players = [
      ...ADJECTIVES.map((adj, i) => ({
        handle: `${adj} ${ANIMALS[i]!.name}`,
        icon: ANIMALS[i]!.emoji,
      })),
      ...ANIMALS.slice(ADJECTIVES.length).map((a) => ({ handle: a.name, icon: a.emoji })),
    ]
    const identity = generateIdentity(seeded(4), players)
    expect(players.map((p) => p.handle)).not.toContain(identity.handle)
  })
})

describe('session state', () => {
  it('starts in the lobby with the creator as owner, on a score of zero', () => {
    const state = fresh()
    expect(state.phase).toBe('lobby')
    expect(state.ownerId).toBe('p1')
    expect(state.players).toEqual([
      {
        ...owner,
        score: 0,
        joinedAt: 1000,
        membership: 'active',
        guesserCount: 0,
        awaySince: null,
      },
    ])
  })

  it('tracks several connections per player, and bumps the revision on each change', () => {
    let state = fresh()
    state = connect(state, { connectionId: 'c1', playerId: 'p1' })
    state = connect(state, { connectionId: 'c2', playerId: 'p1' })
    state = disconnect(state, 'c1', 0)
    expect(state.revision).toBe(3)
    expect(isConnected(state, 'p1')).toBe(true)
    state = disconnect(state, 'c2', 0)
    expect(isConnected(state, 'p1')).toBe(false)
  })

  it('ignores connections for unknown players, repeated connects and unknown disconnects', () => {
    const state = connect(fresh(), { connectionId: 'c1', playerId: 'p1' })
    expect(connect(state, { connectionId: 'c9', playerId: 'nobody' })).toBe(state)
    expect(connect(state, { connectionId: 'c1', playerId: 'p1' })).toBe(state)
    expect(disconnect(state, 'zzz', 0)).toBe(state)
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
      guesserCount: 0,
      awaySince: null,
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
          guesserCount: 0,
          awaySince: null,
          membership: 'waiting',
        },
        {
          id: 'p3',
          handle: 'Gone Goose',
          icon: '🪿',
          score: 4,
          joinedAt: 3,
          guesserCount: 0,
          awaySince: null,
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
    startRound(state, { playerId, expectedRevision }, 10_000, { bank: BANK, random: seeded(7) })

  // Scenarios 4 and 5.
  it('counts connected active and waiting players, but not disconnected or departed ones', () => {
    expect(eligiblePlayers(lobbyWith(3, 'waiting'))).toHaveLength(3)
    expect(eligiblePlayers(disconnect(lobbyWith(3), 'c3', 0))).toHaveLength(2)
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
    expect(start(disconnect(lobbyWith(3), 'c2', 0))).toEqual({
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

describe('updateIdentity (ticket 06)', () => {
  // Owner p1 "Bemused Panda", p2 "Sam" (active) and p3 "Wolf" (waiting).
  const base = (): SessionState => {
    const state = fresh()
    return {
      ...state,
      players: [
        ...state.players,
        {
          id: 'p2',
          handle: 'Sam',
          icon: '🦊',
          score: 0,
          joinedAt: 2,
          guesserCount: 0,
          awaySince: null,
          membership: 'active',
        },
        {
          id: 'p3',
          handle: 'Wolf',
          icon: '🐺',
          score: 0,
          joinedAt: 3,
          guesserCount: 0,
          awaySince: null,
          membership: 'waiting',
        },
      ],
    }
  }
  const change = (handle: string, icon = '🦉', playerId = 'p1', state = base()) =>
    updateIdentity(state, playerId, { handle, icon })

  // Scenario 1.
  it("replaces the player's handle and icon, trimmed, and bumps the revision", () => {
    const result = change('  Night Owl ')
    if (!result.ok) throw new Error(result.reason)
    expect(result.state.players[0]).toMatchObject({ handle: 'Night Owl', icon: '🦉' })
    expect(result.state.revision).toBe(1)
    expect(result.state.players[1]).toEqual(base().players[1])
  })

  // Feedback ticket 06, Scenario 6: only generated handles avoid words in use.
  it('accepts a chosen handle that reuses an adjective and an animal in use', () => {
    expect(change('Bemused Fox', '🐼', 'p2').ok).toBe(true)
  })

  // Scenarios 2 and 3.
  it.each(['', '   '])('refuses an empty handle %j as required', (handle) => {
    expect(change(handle)).toEqual({ ok: false, reason: 'required' })
  })

  // Scenario 4.
  it('accepts 20 characters and refuses 21', () => {
    expect(change('x'.repeat(20)).ok).toBe(true)
    expect(change('x'.repeat(21))).toEqual({ ok: false, reason: 'too-long' })
  })

  // Scenario 5.
  it("refuses another player's handle, ignoring case, but allows recasing your own", () => {
    expect(change('sam')).toEqual({ ok: false, reason: 'taken' })
    expect(change('SAM', '🦊', 'p2').ok).toBe(true)
  })

  // Scenario 6.
  it('refuses an icon that is not one of the animals', () => {
    expect(change('Night Owl', '💩')).toEqual({ ok: false, reason: 'unsupported-icon' })
  })

  // Scenarios 7 and 8.
  it.each(['countdown', 'clues', 'voting'] as const)(
    'in %s, refuses an active player but allows a waiting one',
    (phase) => {
      const state: SessionState = {
        ...base(),
        phase,
        round: {
          number: 1,
          participants: ['p1', 'p2'],
          itemSetId: 'x',
          items: ['A', 'B', 'C', 'D', 'E'],
          targetIndex: 0,
          speakingOrder: ['p2', 'p1'],
          guesserId: 'p1',
          suspects: {},
          guess: null,
          confirmed: [],
          voided: null,
          boostedBefore: [],
        },
      }
      expect(change('Night Owl', '🦉', 'p2', state)).toEqual({ ok: false, reason: 'not-allowed' })
      expect(change('Night Owl', '🦉', 'p3', state).ok).toBe(true)
    },
  )

  it('allows changes between rounds, and refuses them once the session has ended', () => {
    expect(change('Night Owl', '🦉', 'p2', { ...base(), phase: 'interRound' }).ok).toBe(true)
    expect(change('Night Owl', '🦉', 'p2', { ...base(), phase: 'ended' }).ok).toBe(false)
  })
})

describe('round set-up at start (ticket 08)', () => {
  // Owner p1, active p2 and waiting p3, all connected; disconnected p4.
  function ready(): SessionState {
    let state = fresh()
    for (const [id, membership] of [
      ['p2', 'active'],
      ['p3', 'waiting'],
      ['p4', 'active'],
    ] as const) {
      state = {
        ...state,
        players: [
          ...state.players,
          {
            id,
            handle: id,
            icon: '🦊',
            score: 0,
            joinedAt: 1,
            membership,
            guesserCount: 0,
            awaySince: null,
          },
        ],
      }
    }
    for (const id of ['p1', 'p2', 'p3']) state = connect(state, { connectionId: id, playerId: id })
    return state
  }
  const start = (state: SessionState, seed = 1) => {
    const result = startRound(state, { playerId: 'p1', expectedRevision: state.revision }, 0, {
      bank: BANK,
      random: seeded(seed),
    })
    if (!result.ok) throw new Error(result.reason)
    return result.state
  }

  // Ticket 09, Scenario 12.
  it('chooses the guesser from the participants only', () => {
    for (let seed = 1; seed <= 50; seed++) {
      expect(['p1', 'p2', 'p3']).toContain(start(ready(), seed).round?.guesserId)
    }
  })

  it('fixes the connected players as participants, and makes waiting participants active', () => {
    const state = start(ready())
    expect(state.round?.participants).toEqual(['p1', 'p2', 'p3'])
    expect(state.players.find((p) => p.id === 'p3')?.membership).toBe('active')
    expect(state.round?.speakingOrder.slice().sort()).toEqual(['p1', 'p2', 'p3'])
  })

  // Scenarios 2, 3 and 9.
  it('sets up one item set from the bank, with a target among its items', () => {
    const round = start(ready()).round!
    const itemSet = BANK.find((s) => s.id === round.itemSetId)!
    expect(round.items).toEqual(itemSet.items)
    expect(round.targetIndex).toBeGreaterThanOrEqual(0)
    expect(round.targetIndex).toBeLessThan(5)
  })

  // Scenarios 7 and 8: a set only counts as used once revealed (ticket 10 reveals it).
  it('does not count the chosen set as used before it is revealed', () => {
    expect(start(ready()).usedItemSetIds).toEqual([])
  })

  // Scenario 6, through startRound.
  it('makes every set available again once all are used, except the previous one', () => {
    const previous = start(ready())
    const allUsed = {
      ...previous,
      phase: 'lobby' as const,
      usedItemSetIds: BANK.map((s) => s.id),
    }
    for (let seed = 1; seed <= 10; seed++) {
      const next = start(allUsed, seed)
      expect(next.round?.itemSetId).not.toBe(previous.round?.itemSetId)
      expect(next.usedItemSetIds).toEqual([])
    }
  })

  // Privacy: nothing from the round reaches any player during the countdown.
  it('sends no items, target or speaking order in any view during the countdown', () => {
    const state = start(ready())
    for (const viewer of ['p1', 'p2', 'p3', 'p4']) {
      const payload = JSON.stringify(projectFor(state, viewer))
      for (const item of state.round!.items) expect(payload).not.toContain(item)
      expect(payload).not.toMatch(
        /target|speaking|items|participants|guesser|boosted|weight|chance/i,
      )
    }
  })
})

describe('ending the countdown (ticket 10)', () => {
  // Owner p1, p2, p3 connected; p4 active but disconnected; p5 joins during the round.
  function started(seed = 1): SessionState {
    let state = fresh()
    for (const id of ['p2', 'p3', 'p4']) {
      const added = addPlayer(state, { id, handle: id, icon: '🦊' }, 1)
      if (!added.ok) throw new Error(added.reason)
      state = added.state
    }
    for (const id of ['p1', 'p2', 'p3']) state = connect(state, { connectionId: id, playerId: id })
    const result = startRound(state, { playerId: 'p1', expectedRevision: state.revision }, 0, {
      bank: BANK,
      random: seeded(seed),
    })
    if (!result.ok) throw new Error(result.reason)
    const late = addPlayer(result.state, { id: 'p5', handle: 'p5', icon: '🦉' }, 1)
    if (!late.ok) throw new Error(late.reason)
    return connect(late.state, { connectionId: 'p5', playerId: 'p5' })
  }
  const deadline = (state: SessionState) => state.countdownEndsAt!

  it('asks for an alarm at the countdown deadline, and none otherwise', () => {
    const state = started()
    expect(nextDeadline(state, 0)).toBe(COUNTDOWN_MS)
    // Otherwise only the session's expiry is pending (ticket 21).
    expect(nextDeadline(fresh(), 0)).toBe(expiresAt(fresh()))
  })

  // Scenario 8.
  it('moves to the clue phase at the deadline, and marks the item set revealed', () => {
    const state = started()
    const next = endCountdown(state, deadline(state))
    expect(next).toMatchObject({
      phase: 'clues',
      countdownEndsAt: null,
      revision: state.revision + 1,
    })
    expect(next.usedItemSetIds).toEqual([state.round!.itemSetId])
    expect(nextDeadline(next, deadline(state))).toBe(expiresAt(next))
  })

  it('does nothing before the deadline, or a second time', () => {
    const state = started()
    expect(endCountdown(state, deadline(state) - 1)).toBe(state)
    const next = endCountdown(state, deadline(state))
    expect(endCountdown(next, deadline(state) + 5000)).toBe(next)
  })

  // Scenarios 1–3: the participants don't change for the rest of the round.
  it('keeps late joiners and disconnected players out of the round', () => {
    const state = endCountdown(started(), COUNTDOWN_MS)
    expect(state.round!.participants).toEqual(['p1', 'p2', 'p3'])
    expect(state.players.find((p) => p.id === 'p5')?.membership).toBe('waiting')
  })

  // Scenario 8 and AC-05/AC-06: each participant gets what their role allows.
  it('sends insiders the target, the guesser no target, and no one the guesser', () => {
    for (let seed = 1; seed <= 5; seed++) {
      const state = endCountdown(started(seed), COUNTDOWN_MS)
      const round = state.round!
      for (const viewer of round.participants) {
        const view = projectFor(state, viewer)
        expect(view.inRound).toBe(true)
        expect(view.round).toMatchObject({
          number: 1,
          items: round.items,
          speakingOrder: round.speakingOrder,
        })
        if (viewer === round.guesserId) {
          expect(view.round).toMatchObject({ role: 'guesser', targetIndex: null })
        } else {
          expect(view.round).toMatchObject({ role: 'insider', targetIndex: round.targetIndex })
        }
        expect(JSON.stringify(view)).not.toMatch(/guesserId|participants|boosted|guesserCount/)
      }
    }
  })

  it('sends no round information to players who are not taking part', () => {
    const state = endCountdown(started(), COUNTDOWN_MS)
    for (const viewer of ['p4', 'p5']) {
      const view = projectFor(state, viewer)
      expect(view.inRound).toBe(false)
      expect(view.round).toBeNull()
      for (const item of state.round!.items) expect(JSON.stringify(view)).not.toContain(item)
    }
  })

  it('lets a player left out of the round edit their identity, but not a participant', () => {
    const state = endCountdown(started(), COUNTDOWN_MS)
    expect(updateIdentity(state, 'p4', { handle: 'Night Owl', icon: '🦉' }).ok).toBe(true)
    expect(updateIdentity(state, 'p2', { handle: 'Night Owl', icon: '🦉' })).toEqual({
      ok: false,
      reason: 'not-allowed',
    })
  })

  // Scenario 6.
  it('refuses to start another round during the clue phase', () => {
    const state = endCountdown(started(), COUNTDOWN_MS)
    const result = startRound(state, { playerId: 'p1', expectedRevision: state.revision }, 0, {
      bank: BANK,
      random: seeded(1),
    })
    expect(result).toEqual({ ok: false, reason: 'wrong-phase' })
  })
})

describe('clue phase choices (ticket 11)', () => {
  // A round in the clue phase with participants p1–p4. Returns the state and its guesser.
  function inClues(seed = 2) {
    let state = fresh()
    for (const id of ['p2', 'p3', 'p4']) {
      const added = addPlayer(state, { id, handle: id, icon: '🦊' }, 1)
      if (!added.ok) throw new Error(added.reason)
      state = added.state
    }
    for (const id of ['p1', 'p2', 'p3', 'p4']) {
      state = connect(state, { connectionId: id, playerId: id })
    }
    const started = startRound(state, { playerId: 'p1', expectedRevision: state.revision }, 0, {
      bank: BANK,
      random: seeded(seed),
    })
    if (!started.ok) throw new Error(started.reason)
    const clues = endCountdown(started.state, COUNTDOWN_MS)
    const guesser = clues.round!.guesserId
    const insiders = clues.round!.participants.filter((id) => id !== guesser)
    return { state: clues, guesser, insiders: insiders as [string, string, string] }
  }
  const ok = <T extends { ok: boolean }>(result: T) => {
    if (!result.ok) throw new Error(JSON.stringify(result))
    return (result as T & { ok: true; state: SessionState }).state
  }

  // Scenario 4.
  it("records an insider's suspect, replacing an earlier one", () => {
    const { state, guesser, insiders } = inClues()
    const [a, b] = insiders
    const once = ok(chooseSuspect(state, a, { round: 1, playerId: b }))
    const twice = ok(chooseSuspect(once, a, { round: 1, playerId: guesser }))
    expect(twice.round!.suspects).toEqual({ [a]: guesser })
    expect(twice.revision).toBe(state.revision + 2)
  })

  // Scenario 5.
  it("records the guesser's item, replacing an earlier one", () => {
    const { state, guesser } = inClues()
    const once = ok(chooseItem(state, guesser, { round: 1, index: 1 }))
    expect(ok(chooseItem(once, guesser, { round: 1, index: 4 })).round!.guess).toBe(4)
  })

  // Scenarios 6–8 and other refusals.
  it('refuses bad choices', () => {
    const { state, guesser, insiders } = inClues()
    const [a] = insiders
    expect(chooseSuspect(state, a, { round: 1, playerId: a })).toEqual({
      ok: false,
      reason: 'self',
    })
    expect(chooseItem(state, a, { round: 1, index: 0 })).toEqual({
      ok: false,
      reason: 'wrong-role',
    })
    expect(chooseSuspect(state, guesser, { round: 1, playerId: a })).toEqual({
      ok: false,
      reason: 'wrong-role',
    })
    expect(chooseSuspect(state, a, { round: 1, playerId: 'nobody' })).toEqual({
      ok: false,
      reason: 'not-a-participant',
    })
    expect(chooseItem(state, guesser, { round: 1, index: 5 })).toEqual({
      ok: false,
      reason: 'bad-index',
    })
    expect(chooseItem(state, guesser, { round: 2, index: 0 })).toEqual({
      ok: false,
      reason: 'wrong-round',
    })
    expect(chooseItem({ ...state, phase: 'interRound' }, guesser, { round: 1, index: 0 })).toEqual({
      ok: false,
      reason: 'wrong-phase',
    })
  })

  // Scenarios 1–3 and 9: each view holds only the viewer's own choice; the owner gets no more.
  it("sends each player only their own choice, and no one else's", () => {
    const { state, guesser, insiders } = inClues()
    let next = ok(chooseItem(state, guesser, { round: 1, index: 3 }))
    next = ok(chooseSuspect(next, insiders[0], { round: 1, playerId: insiders[1] }))
    next = ok(chooseSuspect(next, insiders[1], { round: 1, playerId: guesser }))
    for (const viewer of next.round!.participants) {
      const view = projectFor(next, viewer)
      if (viewer === guesser) {
        expect(view.round).toMatchObject({
          selectedItemIndex: 3,
          selectedPlayerId: null,
          targetIndex: null,
        })
      } else {
        expect(view.round).toMatchObject({
          selectedItemIndex: null,
          selectedPlayerId: next.round!.suspects[viewer] ?? null,
          targetIndex: next.round!.targetIndex,
        })
      }
      const keys = Object.keys(view.round!).sort()
      expect(keys).toEqual([
        'confirmed',
        'confirmedCount',
        'items',
        'left',
        'number',
        'role',
        'selectedItemIndex',
        'selectedPlayerId',
        'speakingOrder',
        'targetIndex',
      ])
    }
  })

  // Scenarios 10 and 11.
  it('lets only the session owner end the clues, keeping every choice', () => {
    const { state, guesser, insiders } = inClues()
    const chosen = ok(chooseItem(state, guesser, { round: 1, index: 2 }))
    const notOwner = chosen.round!.participants.find((id) => id !== 'p1')!
    expect(endClues(chosen, notOwner, { round: 1 })).toEqual({ ok: false, reason: 'not-owner' })
    const voting = ok(endClues(chosen, 'p1', { round: 1 }))
    expect(voting.phase).toBe('voting')
    expect(voting.round!.guess).toBe(2)
    expect(endClues(voting, 'p1', { round: 1 })).toEqual({ ok: false, reason: 'wrong-phase' })
    // Choices may still change during voting (until ticket 12's confirmation).
    expect(chooseSuspect(voting, insiders[0], { round: 1, playerId: guesser }).ok).toBe(true)
  })

  // Ticket 12.
  describe('confirming in the voting phase', () => {
    const voting = () => {
      const { state, guesser, insiders } = inClues()
      return { state: ok(endClues(state, 'p1', { round: 1 })), guesser, insiders }
    }
    const confirm = (
      state: SessionState,
      id: string,
      choice: { playerId?: string; index?: number },
    ) => confirmChoice(state, id, { round: 1, ...choice })

    // Scenarios 1, 2 and 8.
    it('records and locks a vote and a guess, the session owner included', () => {
      const { state, guesser, insiders } = voting()
      let next = ok(confirm(state, insiders[0], { playerId: guesser }))
      next = ok(confirm(next, guesser, { index: 2 }))
      expect(next.round!.suspects[insiders[0]]).toBe(guesser)
      expect(next.round!.guess).toBe(2)
      expect(next.round!.confirmed).toEqual([insiders[0], guesser])
      expect(next.phase).toBe('voting')
    })

    // Scenario 3.
    it('lets a player change their choice before confirming', () => {
      const { state, guesser, insiders } = voting()
      const changed = ok(chooseSuspect(state, insiders[0], { round: 1, playerId: insiders[1] }))
      expect(
        ok(chooseSuspect(changed, insiders[0], { round: 1, playerId: guesser })).round!.suspects[
          insiders[0]
        ],
      ).toBe(guesser)
    })

    // Scenarios 4 and 5.
    it('refuses a confirmation with no choice, or a vote for yourself', () => {
      const { state, insiders } = voting()
      expect(confirm(state, insiders[0], {})).toEqual({ ok: false, reason: 'no-choice' })
      expect(confirm(state, insiders[0], { playerId: insiders[0] })).toEqual({
        ok: false,
        reason: 'self',
      })
    })

    // Scenarios 6 and 7.
    it('locks a confirmed choice, and treats a repeat as no change', () => {
      const { state, guesser, insiders } = voting()
      const confirmed = ok(confirm(state, insiders[0], { playerId: guesser }))
      expect(chooseSuspect(confirmed, insiders[0], { round: 1, playerId: insiders[1] })).toEqual({
        ok: false,
        reason: 'confirmed',
      })
      expect(confirm(confirmed, insiders[0], { playerId: insiders[1] })).toEqual({
        ok: false,
        reason: 'confirmed',
      })
      const repeat = confirm(confirmed, insiders[0], { playerId: guesser })
      expect(repeat).toEqual({ ok: true, state: confirmed, changed: false })
    })

    it('refuses a confirmation outside voting', () => {
      const { state, guesser } = inClues()
      expect(confirm(state, guesser, { index: 0 })).toEqual({ ok: false, reason: 'wrong-phase' })
    })

    // Scenarios 9 and 11.
    it('closes voting on the last confirmation, and not before, connected or not', () => {
      const { state, guesser, insiders } = voting()
      // insiders[2] disconnects; voting still waits for them.
      let next = disconnect(state, insiders[2], 0)
      next = ok(confirm(next, guesser, { index: 1 }))
      next = ok(confirm(next, insiders[0], { playerId: guesser }))
      next = ok(confirm(next, insiders[1], { playerId: insiders[0] }))
      expect(next.phase).toBe('voting')
      next = ok(confirm(next, insiders[2], { playerId: guesser }))
      expect(next.phase).toBe('interRound')
      expect(next.round!.confirmed).toHaveLength(4)
    })

    // Scenarios 12 and 13.
    it('tells only confirmed players the count, and no one who has confirmed', () => {
      const { state, guesser, insiders } = voting()
      const next = ok(
        confirm(ok(confirm(state, guesser, { index: 1 })), insiders[0], { playerId: guesser }),
      )
      expect(projectFor(next, guesser).round).toMatchObject({ confirmed: true, confirmedCount: 2 })
      expect(projectFor(next, insiders[1]).round).toMatchObject({
        confirmed: false,
        confirmedCount: null,
      })
      const payload = JSON.stringify(projectFor(next, insiders[1]))
      expect(payload).not.toContain('"selectedItemIndex":1')
    })
  })

  // Ticket 13.
  describe('closing voting scores the round', () => {
    function closed() {
      const { state, guesser, insiders } = inClues()
      let next = ok(endClues(state, 'p1', { round: 1 }))
      const target = next.round!.targetIndex
      next = ok(confirmChoice(next, guesser, { round: 1, index: target }))
      next = ok(confirmChoice(next, insiders[0], { round: 1, playerId: guesser }))
      next = ok(confirmChoice(next, insiders[1], { round: 1, playerId: guesser }))
      next = ok(confirmChoice(next, insiders[2], { round: 1, playerId: insiders[0] }))
      return { state: next, guesser, insiders }
    }

    // Scenario 12, and ticket 09's selection history.
    it('adds the points to the totals and records the round in the history', () => {
      const { state, guesser, insiders } = closed()
      const score = (id: string) => state.players.find((p) => p.id === id)!.score
      expect(state.phase).toBe('interRound')
      // 1 incorrect − 2 correct + 2 for the target.
      expect(score(guesser)).toBe(1)
      expect([score(insiders[0]), score(insiders[1]), score(insiders[2])]).toEqual([1, 1, 0])
      expect(state.players.find((p) => p.id === guesser)!.guesserCount).toBe(1)
      expect(state.boostedPlayerIds).toEqual([insiders[2]])
    })

    // Scenario 14.
    it('scores only once', () => {
      const { state, guesser } = closed()
      expect(confirmChoice(state, guesser, { round: 1, index: 0 })).toEqual({
        ok: false,
        reason: 'wrong-phase',
      })
    })

    // Scenario 15: everyone gets the full result, including the session owner and non-participants.
    it('reveals the target, the guesser, the guess, every vote and every point', () => {
      const { state, guesser, insiders } = closed()
      const result = projectFor(state, insiders[0]).result!
      expect(result).toMatchObject({
        number: 1,
        voided: false,
        targetIndex: state.round!.targetIndex,
        guesserId: guesser,
        guess: state.round!.targetIndex,
        correctVotes: 2,
        incorrectVotes: 1,
      })
      expect(result.rows.map((r) => r.points)).toEqual([1, 1, 1, 0])
      expect(Object.fromEntries(result.rows.map((r) => [r.playerId, r.votedFor]))).toEqual({
        [guesser]: null,
        [insiders[0]]: guesser,
        [insiders[1]]: guesser,
        [insiders[2]]: insiders[0],
      })
      expect(projectFor(state, guesser).result).toEqual(result)
    })

    // Scenarios 13 and 16: a voided round (reachable from ticket 18's early close) keeps its
    // secrets, gives no points, and leaves the selection history alone.
    it('voids a round with fewer than two valid votes, and reveals none of its secrets', () => {
      const { state, guesser, insiders } = inClues()
      let voting = ok(endClues({ ...state, boostedPlayerIds: [insiders[2]] }, 'p1', { round: 1 }))
      // One confirmed vote, and one provisional vote that doesn't count.
      voting = ok(confirmChoice(voting, insiders[0], { round: 1, playerId: guesser }))
      voting = ok(chooseSuspect(voting, insiders[1], { round: 1, playerId: guesser }))
      const voided = closeVoting(voting)
      expect(voided.phase).toBe('interRound')
      expect(voided.players.map((p) => p.score)).toEqual([0, 0, 0, 0])
      expect(voided.players.map((p) => p.guesserCount)).toEqual([0, 0, 0, 0])
      expect(voided.boostedPlayerIds).toEqual([])
      for (const viewer of voided.round!.participants) {
        const result = projectFor(voided, viewer).result!
        expect(result).toMatchObject({
          voided: true,
          items: null,
          targetIndex: null,
          guesserId: null,
          guess: null,
          correctVotes: null,
          incorrectVotes: null,
        })
        expect(result.rows.every((r) => r.points === 0 && r.votedFor === null)).toBe(true)
      }
    })
  })

  // Ticket 14.
  describe('Back to lobby', () => {
    function between() {
      const { state, guesser, insiders } = inClues()
      let next = ok(endClues(state, 'p1', { round: 1 }))
      next = ok(confirmChoice(next, guesser, { round: 1, index: 0 }))
      for (const id of insiders) next = ok(confirmChoice(next, id, { round: 1, playerId: guesser }))
      return next
    }

    // Scenario 8.
    it('returns to the lobby keeping totals and selection history', () => {
      const state = between()
      const lobby = ok(returnToLobby(state, 'p1', { expectedRevision: state.revision }))
      expect(lobby.phase).toBe('lobby')
      expect(lobby.revision).toBe(state.revision + 1)
      expect(lobby.players).toEqual(state.players)
      expect(lobby.boostedPlayerIds).toEqual(state.boostedPlayerIds)
      expect(lobby.usedItemSetIds).toEqual(state.usedItemSetIds)
      expect(projectFor(lobby, 'p1')).toMatchObject({ result: null, leaderboard: null })
    })

    // Scenarios 9 and 10, and a repeated tap.
    it('refuses other players, a round in progress, and a stale request', () => {
      const state = between()
      const notOwner = state.players.find((p) => p.id !== 'p1')!.id
      expect(returnToLobby(state, notOwner, { expectedRevision: state.revision })).toEqual({
        ok: false,
        reason: 'not-owner',
      })
      const { state: clues } = inClues()
      expect(returnToLobby(clues, 'p1', { expectedRevision: clues.revision })).toEqual({
        ok: false,
        reason: 'wrong-phase',
      })
      expect(returnToLobby(state, 'p1', { expectedRevision: state.revision - 1 })).toEqual({
        ok: false,
        reason: 'stale',
      })
    })

    // Scenario 7.
    it('refuses Next round from anyone but the session owner', () => {
      const state = between()
      const notOwner = state.players.find((p) => p.id !== 'p1')!.id
      const result = startRound(
        state,
        { playerId: notOwner, expectedRevision: state.revision },
        0,
        {
          bank: BANK,
          random: seeded(1),
        },
      )
      expect(result).toEqual({ ok: false, reason: 'not-owner' })
    })
  })

  // Ticket 15.
  describe('waiting players', () => {
    const join = (state: SessionState, id: string) =>
      ok(addPlayer(state, { id, handle: `Late ${id}`, icon: '🦉' }, 5))
    const membershipOf = (state: SessionState, id: string) =>
      state.players.find((p) => p.id === id)!.membership

    // Scenarios 1–3.
    it('makes a player who joins during a round a waiting player, and between rounds an active one', () => {
      const { state, guesser } = inClues()
      const countdown = { ...state, phase: 'countdown' as const }
      for (const phase of [countdown, state, ok(endClues(state, 'p1', { round: 1 }))]) {
        const joined = join(phase, 'late')
        expect(membershipOf(joined, 'late')).toBe('waiting')
        expect(joined.round!.participants).not.toContain('late')
      }
      expect(membershipOf(join(fresh(), 'late'), 'late')).toBe('active')
      const between = closeVoting(ok(endClues(state, 'p1', { round: 1 })))
      const joined = join(between, 'late')
      expect(joined.players.find((p) => p.id === 'late')).toMatchObject({
        membership: 'active',
        score: 0,
        guesserCount: 0,
      })
      void guesser
    })

    // Scenario 4.
    it('sends a waiting player no round data in any round phase', () => {
      const { state, guesser, insiders } = inClues()
      let next = join(state, 'late')
      const items = next.round!.items
      const check = (s: SessionState) => {
        const view = projectFor(s, 'late')
        expect(view).toMatchObject({ inRound: false, round: null, result: null })
        const json = JSON.stringify(view)
        for (const item of items) expect(json).not.toContain(`"${item}"`)
        expect(json).not.toMatch(/guesser|insider|confirmed|selected/i)
      }
      check({ ...next, phase: 'countdown' })
      check(next)
      next = ok(endClues(next, 'p1', { round: 1 }))
      next = ok(confirmChoice(next, guesser, { round: 1, index: 2 }))
      next = ok(confirmChoice(next, insiders[0], { round: 1, playerId: guesser }))
      check(next)
    })

    // Scenarios 6, 15 and 16.
    it('makes waiting players active when the round is scored or voided, with the leaderboard only', () => {
      const { state, guesser, insiders } = inClues()
      let voting = ok(endClues(join(state, 'late'), 'p1', { round: 1 }))
      expect(membershipOf(closeVoting(voting), 'late')).toBe('active')

      voting = ok(confirmChoice(voting, guesser, { round: 1, index: 0 }))
      for (const id of insiders)
        voting = ok(confirmChoice(voting, id, { round: 1, playerId: guesser }))
      expect(voting.phase).toBe('interRound')
      expect(membershipOf(voting, 'late')).toBe('active')
      const late = projectFor(voting, 'late')
      expect(late.result).toBeNull()
      expect(late.leaderboard!.map((e) => e.playerId)).toContain('late')
      expect(projectFor(voting, guesser).result).not.toBeNull()
    })

    // Scenario 7.
    it('leaves a disconnected former waiting player out of the next round', () => {
      const { state } = inClues()
      let next = closeVoting(ok(endClues(join(state, 'late'), 'p1', { round: 1 })))
      next = connect(next, { connectionId: 'late-1', playerId: 'late' })
      next = disconnect(next, 'late-1', 0)
      const started = ok(
        startRound(next, { playerId: 'p1', expectedRevision: next.revision }, 10, {
          bank: BANK,
          random: seeded(3),
        }),
      )
      expect(started.round!.participants).not.toContain('late')
    })

    // Leave session (ticket 15; ticket 19 covers the session owner and participants).
    it('lets a waiting player leave', () => {
      const { state } = inClues()
      const joined = connect(join(state, 'late'), { connectionId: 'late-1', playerId: 'late' })
      const left = ok(leaveSession(joined, 'late', 0))
      expect(membershipOf(left, 'late')).toBe('departed')
      expect(left.connections.some((c) => c.playerId === 'late')).toBe(false)
      expect(left.revision).toBe(joined.revision + 1)
      expect(projectFor(left, 'p1').players.map((p) => p.id)).not.toContain('late')
      expect(leaveSession(left, 'late', 0)).toEqual({
        ok: false,
        reason: 'departed',
      })
    })
  })
})
