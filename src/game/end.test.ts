import { describe, expect, it } from 'vitest'
import { parseItemBank } from './items.ts'
import { projectFor } from './projection.ts'
import {
  COUNTDOWN_MS,
  addPlayer,
  closeVotingEarly,
  confirmChoice,
  connect,
  createSession,
  endClues,
  endCountdown,
  endSession,
  leaveSession,
  startRound,
  voidRound,
  type SessionState,
} from './session.ts'

// Ticket 20: ending the session and the final leaderboard.

const BANK = parseItemBank(
  'category,difficulty,item_1,item_2,item_3,item_4,item_5\n' +
    'Mixed,easy,Candle,Lighthouse,Campfire,Torch,Sun\n' +
    'Food,easy,Popcorn,Honey,Peanut Butter,Caramel,Marshmallow\n',
)

const ok = <T extends { ok: boolean }>(result: T) => {
  if (!result.ok) throw new Error(JSON.stringify(result))
  return (result as T & { ok: true; state: SessionState }).state
}

// p1 owns the session; handles sort as Ana, Bea, Cal, Dee.
const HANDLES: Record<string, string> = { p1: 'Dee', p2: 'Bea', p3: 'Cal', p4: 'Ana' }
function lobby() {
  let state = createSession({
    sessionId: 's1',
    code: '0042',
    owner: { id: 'p1', handle: HANDLES.p1!, icon: '🐼' },
    now: 0,
  })
  for (const id of ['p2', 'p3', 'p4'])
    state = ok(addPlayer(state, { id, handle: HANDLES[id]!, icon: '🦊' }, 0))
  for (const id of ['p1', 'p2', 'p3', 'p4'])
    state = connect(state, { connectionId: id, playerId: id })
  return state
}

// Plays a round in which everyone confirms: insiders vote for the guesser, who guesses item 0.
function scoredRound(state: SessionState) {
  const started = ok(
    startRound(state, { playerId: 'p1', expectedRevision: state.revision }, 0, {
      bank: BANK,
      random: () => 0.3,
    }),
  )
  let next = ok(endClues(endCountdown(started, COUNTDOWN_MS), 'p1', { round: started.roundNumber }))
  const round = next.round!
  for (const id of round.participants) {
    const choice = id === round.guesserId ? { index: 0 } : { playerId: round.guesserId }
    next = ok(confirmChoice(next, id, { round: round.number, ...choice }))
  }
  return next
}

const end = (state: SessionState, playerId = 'p1') =>
  endSession(state, playerId, { expectedRevision: state.revision })
const withScores = (state: SessionState, scores: Record<string, number>) => ({
  ...state,
  players: state.players.map((p) => ({ ...p, score: scores[p.id] ?? p.score })),
})

describe('ending the session (ticket 20)', () => {
  // Scenario 1.
  it('ends from the lobby or between rounds, for every player', () => {
    for (const state of [lobby(), scoredRound(lobby())]) {
      const ended = ok(end(state))
      expect(ended.phase).toBe('ended')
      expect(ended.revision).toBe(state.revision + 1)
      for (const id of ['p1', 'p2', 'p3', 'p4']) {
        const view = projectFor(ended, id)
        expect(view.leaderboard).toHaveLength(4)
        expect(view.final).not.toBeNull()
        expect(view.actions).toEqual([])
      }
    }
  })

  // Scenario 2, and the ticket 17 rules.
  it('is refused during a round, from other players, and when stale', () => {
    const before = lobby()
    const started = ok(
      startRound(before, { playerId: 'p1', expectedRevision: before.revision }, 0, {
        bank: BANK,
        random: () => 0.3,
      }),
    )
    expect(end(started)).toEqual({ ok: false, reason: 'wrong-phase' })
    expect(end(endCountdown(started, COUNTDOWN_MS))).toEqual({ ok: false, reason: 'wrong-phase' })
    expect(end(lobby(), 'p2')).toEqual({ ok: false, reason: 'not-owner' })
    const state = lobby()
    expect(endSession(state, 'p1', { expectedRevision: state.revision - 1 })).toEqual({
      ok: false,
      reason: 'stale',
    })
  })

  // Scenarios 7 and 8.
  it('allows no joins or rounds afterwards', () => {
    const ended = ok(end(scoredRound(lobby())))
    expect(addPlayer(ended, { id: 'p9', handle: 'Late', icon: '🦉' }, 9)).toEqual({
      ok: false,
      reason: 'ended',
    })
    expect(
      startRound(ended, { playerId: 'p1', expectedRevision: ended.revision }, 0, {
        bank: BANK,
        random: () => 0.3,
      }),
    ).toEqual({ ok: false, reason: 'wrong-phase' })
  })
})

describe('the final leaderboard (ticket 20)', () => {
  // Scenarios 3–5: departed players keep their total, ties share a rank and sort by handle, and
  // every player on the highest total wins, departed or not.
  it('ranks everyone, departed players included, and names every winner', () => {
    let state = withScores(scoredRound(lobby()), { p1: 3, p2: 5, p3: 2, p4: 5 })
    state = ok(leaveSession(state, 'p2', 0))
    const view = projectFor(ok(end(state)), 'p1')
    expect(view.leaderboard!.map((e) => [e.handle, e.rank, e.total, e.departed])).toEqual([
      ['Ana', 1, 5, false],
      ['Bea', 1, 5, true],
      ['Dee', 3, 3, false],
      ['Cal', 4, 2, false],
    ])
    expect(view.final).toEqual({ winnerIds: ['p4', 'p2'], roundsScored: 1 })
  })

  // Scenario 6.
  it('names no winner when no round was scored', () => {
    expect(projectFor(ok(end(lobby())), 'p1').final).toEqual({ winnerIds: [], roundsScored: 0 })
  })

  // Scenario 13: voided rounds don't count, whether voided before or after their results.
  it('counts scored rounds only', () => {
    let state = scoredRound(lobby())
    state = scoredRound(state)
    expect(state.roundsScored).toBe(2)
    state = ok(voidRound(state, 'p1', { round: 2 }))
    expect(state.roundsScored).toBe(1)
    // A round closed early with no votes is voided.
    const started = ok(
      startRound(state, { playerId: 'p1', expectedRevision: state.revision }, 0, {
        bank: BANK,
        random: () => 0.3,
      }),
    )
    const voting = ok(endClues(endCountdown(started, COUNTDOWN_MS), 'p1', { round: 3 }))
    state = ok(closeVotingEarly(voting, 'p1', { round: 3 }))
    expect(state.roundsScored).toBe(1)
    expect(projectFor(ok(end(state)), 'p2').final!.roundsScored).toBe(1)
  })

  it('sends no final view before the end', () => {
    expect(projectFor(lobby(), 'p1').final).toBeNull()
    expect(projectFor(scoredRound(lobby()), 'p1').final).toBeNull()
  })
})
