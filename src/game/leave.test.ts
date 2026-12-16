import { describe, expect, it } from 'vitest'
import { parseItemBank } from './items.ts'
import { projectFor } from './projection.ts'
import {
  COUNTDOWN_MS,
  OWNER_GRACE_MS,
  addPlayer,
  chooseSuspect,
  closeVotingEarly,
  confirmChoice,
  connect,
  createSession,
  disconnect,
  endClues,
  endCountdown,
  leaveSession,
  expiresAt,
  nextDeadline,
  settleOwnership,
  startRound,
  transferOwnership,
  type SessionState,
} from './session.ts'

// Ticket 19: leaving a session and passing ownership on.

const BANK = parseItemBank(
  'category,difficulty,item_1,item_2,item_3,item_4,item_5\n' +
    'Mixed,easy,Candle,Lighthouse,Campfire,Torch,Sun\n',
)

const ok = <T extends { ok: boolean }>(result: T) => {
  if (!result.ok) throw new Error(JSON.stringify(result))
  return (result as T & { ok: true; state: SessionState }).state
}

// p1 owns the session; p1–p4 joined in that order and are connected as cN.
function lobby(ids = ['p1', 'p2', 'p3', 'p4']) {
  let state = createSession({
    sessionId: 's1',
    code: '0042',
    owner: { id: 'p1', handle: 'Owner', icon: '🐼' },
    now: 0,
  })
  for (const [n, id] of ids.slice(1).entries())
    state = ok(addPlayer(state, { id, handle: `Player ${id}`, icon: '🦊' }, n + 1))
  for (const id of ids) state = connect(state, { connectionId: `c${id}`, playerId: id })
  return state
}
const start = (state: SessionState) =>
  ok(
    startRound(state, { playerId: state.ownerId, expectedRevision: state.revision }, 0, {
      bank: BANK,
      random: () => 0.3,
    }),
  )
const clues = (state = lobby()) => endCountdown(start(state), COUNTDOWN_MS)
const voting = (state = lobby()) => {
  const c = clues(state)
  return ok(endClues(c, c.ownerId, { round: c.round!.number }))
}
const roles = (state: SessionState) => {
  const round = state.round!
  return {
    guesser: round.guesserId,
    insiders: round.participants.filter((id) => id !== round.guesserId),
  }
}
const member = (state: SessionState, id: string) => state.players.find((p) => p.id === id)!

describe('leaving (ticket 19)', () => {
  // Scenarios 1 and 2.
  it('marks the player departed, keeps their total and leaves them out of later rounds', () => {
    let state = lobby()
    state = {
      ...state,
      players: state.players.map((p) => (p.id === 'p2' ? { ...p, score: 5 } : p)),
    }
    const left = ok(leaveSession(state, 'p2', 0))
    expect(member(left, 'p2')).toMatchObject({ membership: 'departed', score: 5 })
    expect(projectFor(left, 'p1').players.map((p) => p.id)).not.toContain('p2')
    expect(start(left).round!.participants).not.toContain('p2')
  })

  // Scenario 3.
  it('voids the round when a participant leaves during the countdown', () => {
    const counting = start(lobby())
    const left = ok(leaveSession(counting, 'p3', 0))
    expect(left.phase).toBe('interRound')
    expect(left.round!.voided).toEqual({ by: 'departure', in: 'countdown' })
    expect(projectFor(left, 'p1').result).toMatchObject({ voidedBy: 'departure', items: null })
  })

  // Scenario 4.
  it('voids the round when the guesser leaves during the clues or voting', () => {
    for (const state of [clues(), voting()]) {
      const { guesser } = roles(state)
      const left = ok(leaveSession(state, guesser, 0))
      expect(left.phase).toBe('interRound')
      expect(left.round!.voided).toMatchObject({ by: 'departure' })
      expect(left.players.every((p) => p.score === 0)).toBe(true)
    }
  })

  // Scenarios 5–7.
  it('keeps the round going when an insider leaves, counting only a confirmed vote', () => {
    let state = voting()
    const { guesser, insiders } = roles(state)
    const [a, b, c] = insiders as [string, string, string]
    state = ok(confirmChoice(state, a, { round: 1, playerId: guesser }))
    state = ok(chooseSuspect(state, b, { round: 1, playerId: guesser }))
    state = ok(leaveSession(state, a, 0))
    state = ok(leaveSession(state, b, 0))
    expect(state.phase).toBe('voting')
    // Everyone still here confirms; voting stays open for the session owner to close.
    state = ok(confirmChoice(state, c, { round: 1, playerId: guesser }))
    state = ok(confirmChoice(state, guesser, { round: 1, index: 0 }))
    expect(state.phase).toBe('voting')
    const owner = state.ownerId
    const closed = ok(closeVotingEarly(state, owner, { round: 1 }))
    // a's confirmed vote counts; b's choice is missing. Two valid votes: scored.
    expect(projectFor(closed, c).result).toMatchObject({ voided: false })
    expect(member(closed, a).score).toBeGreaterThan(0)
    expect(member(closed, b).score).toBe(0)
  })

  it('lists a participant who left in the round view, by handle', () => {
    const state = clues()
    const { insiders, guesser } = roles(state)
    const left = ok(leaveSession(state, insiders[0]!, 0))
    const view = projectFor(left, guesser).round!
    expect(view.speakingOrder).toContain(insiders[0])
    const { handle, icon } = member(left, insiders[0]!)
    expect(view.left).toEqual([{ id: insiders[0], handle, icon }])
  })

  // Scenario 8.
  it('ends the session when the last player leaves', () => {
    let state = lobby(['p1', 'p2'])
    state = ok(leaveSession(state, 'p2', 0))
    state = ok(leaveSession(state, 'p1', 0))
    expect(state.phase).toBe('ended')
    expect(addPlayer(state, { id: 'p9', handle: 'x', icon: '🦊' }, 9)).toEqual({
      ok: false,
      reason: 'ended',
    })
  })

  it('refuses a repeated leave', () => {
    const left = ok(leaveSession(lobby(), 'p2', 0))
    expect(leaveSession(left, 'p2', 0)).toEqual({ ok: false, reason: 'departed' })
  })
})

describe('transferring ownership (ticket 19)', () => {
  // Scenario 10.
  it('makes the chosen player the session owner, between rounds or in the lobby', () => {
    const state = lobby()
    const moved = ok(
      transferOwnership(state, 'p1', { playerId: 'p3', expectedRevision: state.revision }),
    )
    expect(moved.ownerId).toBe('p3')
    expect(moved.phase).toBe('lobby')
    expect(member(moved, 'p1').membership).toBe('active')
    // Scenario 17: the new session owner has the owner's actions.
    expect(projectFor(moved, 'p3').actions).toContain('transferOwnership')
    expect(projectFor(moved, 'p1').actions).not.toContain('transferOwnership')
  })

  // Scenario 11.
  it('refuses a disconnected, waiting, departed or current owner, and other phases', () => {
    let state = lobby()
    state = disconnect(state, 'cp2', 0)
    state = ok(leaveSession(state, 'p3', 0))
    const to = (playerId: string, s = state) =>
      transferOwnership(s, 'p1', { playerId, expectedRevision: s.revision })
    for (const id of ['p2', 'p3', 'p1', 'nobody'])
      expect(to(id)).toEqual({ ok: false, reason: 'not-eligible' })
    const during = clues(lobby())
    const waiting = ok(addPlayer(during, { id: 'w', handle: 'W', icon: '🦉' }, 9))
    expect(to('p2', waiting)).toEqual({ ok: false, reason: 'wrong-phase' })
    expect(
      transferOwnership(state, 'p4', { playerId: 'p1', expectedRevision: state.revision }),
    ).toEqual({ ok: false, reason: 'not-owner' })
  })
})

describe('settleOwnership (ticket 19)', () => {
  // Scenario 12.
  it('passes ownership to the earliest-joined connected active player when the owner leaves', () => {
    const state = disconnect(lobby(), 'cp2', 0)
    const left = ok(leaveSession(state, 'p1', 0))
    expect(left.ownerId).toBe('p3')
  })

  // Scenario 13.
  it('waits 60 seconds for a disconnected session owner, then passes ownership', () => {
    const away = disconnect(lobby(), 'cp1', 1000)
    expect(away.players[0]!.awaySince).toBe(1000)
    expect(nextDeadline(away, 1000)).toBe(1000 + OWNER_GRACE_MS)
    expect(settleOwnership(away, 1000 + OWNER_GRACE_MS - 1).ownerId).toBe('p1')
    const moved = settleOwnership(away, 1000 + OWNER_GRACE_MS)
    expect(moved.ownerId).toBe('p2')
    expect(moved.revision).toBe(away.revision + 1)
    // Back as an ordinary player.
    const back = settleOwnership(connect(moved, { connectionId: 'cp1b', playerId: 'p1' }), 1e9)
    expect(back.ownerId).toBe('p2')
  })

  it('keeps the session owner who reconnects within the grace period', () => {
    const away = disconnect(lobby(), 'cp1', 1000)
    const back = connect(away, { connectionId: 'cp1b', playerId: 'p1' })
    expect(back.players[0]!.awaySince).toBeNull()
    expect(settleOwnership(back, 1e9).ownerId).toBe('p1')
  })

  it("doesn't start the grace period while the owner still has another socket", () => {
    const two = connect(lobby(), { connectionId: 'cp1b', playerId: 'p1' })
    expect(disconnect(two, 'cp1', 1000).players[0]!.awaySince).toBeNull()
  })

  // Scenarios 14 and 15.
  it('voids the round and promotes a connected waiting player when no active player is here', () => {
    for (const how of ['leave', 'away'] as const) {
      let state = clues(lobby(['p1', 'p2', 'p3']))
      state = ok(addPlayer(state, { id: 'w', handle: 'W', icon: '🦉' }, 9))
      state = connect(state, { connectionId: 'cw', playerId: 'w' })
      state = disconnect(disconnect(state, 'cp2', 0), 'cp3', 0)
      const next =
        how === 'leave'
          ? ok(leaveSession(state, 'p1', 0))
          : settleOwnership(disconnect(state, 'cp1', 0), OWNER_GRACE_MS)
      expect(next.phase).toBe('interRound')
      expect(next.round!.voided).toMatchObject({ by: 'departure' })
      expect(member(next, 'w').membership).toBe('active')
      expect(next.ownerId).toBe('w')
    }
  })

  // Scenario 16.
  it('gives ownership to the first player to reconnect after the owner left alone', () => {
    let state = lobby(['p1', 'p2', 'p3'])
    state = disconnect(disconnect(state, 'cp2', 0), 'cp3', 0)
    state = ok(leaveSession(state, 'p1', 0))
    expect(state.ownerId).toBe('p1')
    // Nobody can take over, so no deadline waits on it.
    expect(nextDeadline(state, 0)).toBe(expiresAt(state))
    const back = settleOwnership(connect(state, { connectionId: 'cp3b', playerId: 'p3' }), 5)
    expect(back.ownerId).toBe('p3')
  })
})
