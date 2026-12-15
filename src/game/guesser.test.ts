import { describe, expect, it } from 'vitest'
import {
  GUESSER_WEIGHTING,
  chooseGuesser,
  pickWeighted,
  recordCompletedRound,
  recordVoidedRound,
  selectionChances,
  selectionWeight,
} from './guesser.ts'
import { addPlayer, createSession, type SessionState } from './session.ts'

// Ticket 09: weighted random selection of the guesser.

const seeded = (seed: number) => {
  let s = seed
  return () => {
    s = (s * 1103515245 + 12345) % 2 ** 31
    return s / 2 ** 31
  }
}

// Owner p1 and players p2–p4, all active.
function session(): SessionState {
  let state = createSession({
    sessionId: 's1',
    code: '0042',
    owner: { id: 'p1', handle: 'P1', icon: '🐼' },
    now: 0,
  })
  for (const id of ['p2', 'p3', 'p4']) {
    const added = addPlayer(state, { id, handle: id.toUpperCase(), icon: '🦊' }, 0)
    if (!added.ok) throw new Error(added.reason)
    state = added.state
  }
  return state
}
const count = (state: SessionState, id: string) =>
  state.players.find((p) => p.id === id)!.guesserCount
const participants = ['p1', 'p2', 'p3', 'p4']
// p1 was the guesser; p2 voted wrong (p3), p3 voted right (p1), p4 didn't vote.
const completed = (state = session()) =>
  recordCompletedRound(state, { guesserId: 'p1', participants, votes: { p2: 'p3', p3: 'p1' } })

describe('selection history', () => {
  // Scenario 1.
  it('starts every player with a guesser count of zero', () => {
    expect(session().players.map((p) => p.guesserCount)).toEqual([0, 0, 0, 0])
  })

  // Scenario 2.
  it("adds one to the guesser's count when a round completes, and to no one else's", () => {
    const state = completed()
    expect(state.players.map((p) => p.guesserCount)).toEqual([1, 0, 0, 0])
  })

  // Scenario 3.
  it('changes no count when a round is voided', () => {
    expect(recordVoidedRound(completed()).players.map((p) => p.guesserCount)).toEqual([1, 0, 0, 0])
  })

  // Scenarios 5–9.
  it('gives the modifier only to insiders whose valid vote named the wrong player', () => {
    const state = recordCompletedRound(session(), {
      guesserId: 'p1',
      participants: ['p1', 'p2', 'p3'],
      // p2 wrong; p3 right; p4 voted but did not take part; p1 is the guesser.
      votes: { p1: 'p2', p2: 'p3', p3: 'p1', p4: 'p3' },
    })
    expect(state.boostedPlayerIds).toEqual(['p2'])
  })

  // Scenario 10.
  it('gives no modifier after a voided round', () => {
    expect(recordVoidedRound(completed()).boostedPlayerIds).toEqual([])
  })
})

describe('selectionWeight', () => {
  // Scenario 4.
  it('halves for each round as guesser', () => {
    expect(selectionWeight({ id: 'p1', guesserCount: 2 }, [])).toBe(0.25)
  })

  // Scenario 5.
  it('multiplies by 1.25 after a wrong vote', () => {
    expect(selectionWeight({ id: 'p1', guesserCount: 1 }, ['p1'])).toBe(0.625)
  })

  it('uses the weighting passed in, for playtesting', () => {
    const weighting = { ...GUESSER_WEIGHTING, decay: 0.8 }
    expect(selectionWeight({ id: 'p1', guesserCount: 1 }, [], weighting)).toBe(0.8)
  })

  // Scenario 13.
  it('stays above zero after 100 rounds as guesser', () => {
    expect(selectionWeight({ id: 'p1', guesserCount: 100 }, [])).toBeGreaterThan(0)
    expect(
      selectionChances([selectionWeight({ id: 'p1', guesserCount: 100 }, []), 1, 1])[0],
    ).toBeGreaterThan(0)
  })
})

describe('choosing the guesser', () => {
  // Scenario 11.
  it('gives chances in proportion to the weights', () => {
    expect(selectionChances([1, 1, 0.5])).toEqual([0.4, 0.4, 0.2])
  })

  it.each([
    [0, 0],
    [0.39, 0],
    [0.4, 1],
    [0.79, 1],
    [0.81, 2],
    [0.999999, 2],
  ])('maps a draw of %f onto player %i', (draw, index) => {
    expect(pickWeighted([1, 1, 0.5], () => draw)).toBe(index)
  })

  // Scenario 12.
  it('only ever picks a participant', () => {
    const picked = new Set(
      Array.from({ length: 200 }, (_, n) => chooseGuesser(['p2', 'p4'], session(), seeded(n + 1))),
    )
    expect(picked).toEqual(new Set(['p2', 'p4']))
  })

  // Scenario 14.
  it("keeps last round's guesser eligible", () => {
    const state = completed()
    const picked = new Set(
      Array.from({ length: 400 }, (_, n) => chooseGuesser(participants, state, seeded(n + 1))),
    )
    expect(picked.has('p1')).toBe(true)
  })

  it('uses the history: a draw just past the others picks the boosted player', () => {
    // After completed(): weights p1 0.5, p2 1.25, p3 1, p4 1 (total 3.75).
    const state = completed()
    expect(chooseGuesser(participants, state, () => 0.5 / 3.75 + 0.01)).toBe('p2')
    expect(chooseGuesser(participants, state, () => 1.75 / 3.75 + 0.01)).toBe('p3')
    expect(count(state, 'p1')).toBe(1)
  })
})
