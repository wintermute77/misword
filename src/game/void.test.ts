import { describe, expect, it } from 'vitest'
import { parseItemBank } from './items.ts'
import { leaderboardFor } from './leaderboard.ts'
import { projectFor } from './projection.ts'
import {
  COUNTDOWN_MS,
  addPlayer,
  chooseItem,
  chooseSuspect,
  closeVotingEarly,
  confirmChoice,
  connect,
  createSession,
  endClues,
  endCountdown,
  leaveSession,
  startRound,
  voidRound,
  type SessionState,
} from './session.ts'

// Ticket 18: closing voting early and voiding rounds.

const BANK = parseItemBank(
  'category,difficulty,item_1,item_2,item_3,item_4,item_5\n' +
    'Mixed,easy,Candle,Lighthouse,Campfire,Torch,Sun\n' +
    'Food,easy,Popcorn,Honey,Peanut Butter,Caramel,Marshmallow\n',
)

const ok = <T extends { ok: boolean }>(result: T) => {
  if (!result.ok) throw new Error(JSON.stringify(result))
  return (result as T & { ok: true; state: SessionState }).state
}

// A four-player session, p1 the session owner, all connected.
function lobby() {
  let state = createSession({
    sessionId: 's1',
    code: '0042',
    owner: { id: 'p1', handle: 'Owner', icon: '🐼' },
    now: 0,
  })
  for (const id of ['p2', 'p3', 'p4'])
    state = ok(addPlayer(state, { id, handle: id, icon: '🦊' }, 0))
  for (const id of ['p1', 'p2', 'p3', 'p4'])
    state = connect(state, { connectionId: id, playerId: id })
  return state
}

const start = (state: SessionState, seed = 0.3) =>
  ok(
    startRound(state, { playerId: 'p1', expectedRevision: state.revision }, 0, {
      bank: BANK,
      random: () => seed,
    }),
  )

function inVoting(state = lobby()) {
  const clues = endCountdown(start(state), COUNTDOWN_MS)
  const voting = ok(endClues(clues, 'p1', { round: clues.round!.number }))
  const round = voting.round!
  const insiders = round.participants.filter((id) => id !== round.guesserId)
  return { state: voting, guesser: round.guesserId, insiders, number: round.number }
}

const scores = (state: SessionState) =>
  Object.fromEntries(state.players.map((p) => [p.id, p.score]))
const counts = (state: SessionState) =>
  Object.fromEntries(state.players.map((p) => [p.id, p.guesserCount]))

describe('closing voting early (ticket 18)', () => {
  // Scenarios 1 and 2.
  it('scores only confirmed choices, and counts a missing guess as wrong', () => {
    let { state, guesser, insiders, number } = inVoting()
    const [a, b, c] = insiders as [string, string, string]
    // The guesser picks the target but never confirms it.
    state = ok(chooseItem(state, guesser, { round: number, index: state.round!.targetIndex }))
    state = ok(confirmChoice(state, a, { round: number, playerId: guesser }))
    state = ok(confirmChoice(state, b, { round: number, playerId: c }))
    // c picks someone but never confirms.
    state = ok(chooseSuspect(state, c, { round: number, playerId: guesser }))

    const closed = ok(closeVotingEarly(state, 'p1', { round: number }))
    expect(closed.phase).toBe('interRound')
    expect(closed.revision).toBe(state.revision + 1)
    // Guesser: 1 incorrect − 1 correct, no target. a: 1 + 1 (guesser missed). b: 0 + 1. c: missing.
    expect(scores(closed)).toEqual({ [guesser]: 0, [a]: 2, [b]: 1, [c]: 0 })
    const result = projectFor(closed, a).result!
    expect(result).toMatchObject({ voided: false, voidedBy: null, guess: null })
    expect(result.rows.find((r) => r.playerId === c)!.votedFor).toBeNull()
  })

  // Scenario 3.
  it('voids the round with fewer than two valid votes', () => {
    let { state, guesser, insiders, number } = inVoting()
    state = ok(confirmChoice(state, insiders[0]!, { round: number, playerId: guesser }))
    const closed = ok(closeVotingEarly(state, 'p1', { round: number }))
    expect(scores(closed)).toEqual({ p1: 0, p2: 0, p3: 0, p4: 0 })
    expect(counts(closed)).toEqual(counts(state))
    expect(projectFor(closed, 'p2').result).toMatchObject({ voided: true, voidedBy: 'votes' })
  })

  it('is refused outside voting, from other players, and for another round', () => {
    const { state, number } = inVoting()
    expect(closeVotingEarly(state, 'p2', { round: number })).toEqual({
      ok: false,
      reason: 'not-owner',
    })
    expect(closeVotingEarly(state, 'p1', { round: number + 1 })).toEqual({
      ok: false,
      reason: 'wrong-round',
    })
    const closed = ok(closeVotingEarly(state, 'p1', { round: number }))
    expect(closeVotingEarly(closed, 'p1', { round: number })).toEqual({
      ok: false,
      reason: 'wrong-phase',
    })
  })
})

describe('voiding a round in progress (ticket 18)', () => {
  // Scenarios 4 and 5.
  it('gives no points, clears every choice and leaves the selection history alone', () => {
    // A completed first round sets a modifier, which a voided round clears (ticket 09).
    const { state, guesser, insiders, number } = inVoting()
    for (const phase of ['countdown', 'clues', 'voting'] as const) {
      let current = phase === 'countdown' ? start(lobby()) : state
      if (phase === 'clues') current = endCountdown(start(lobby()), COUNTDOWN_MS)
      if (phase === 'voting') {
        current = ok(confirmChoice(state, insiders[0]!, { round: number, playerId: guesser }))
        current = ok(chooseSuspect(current, insiders[1]!, { round: number, playerId: guesser }))
      }
      const n = current.round!.number
      const voided = ok(voidRound(current, 'p1', { round: n }))
      expect(voided.phase).toBe('interRound')
      expect(voided.revision).toBe(current.revision + 1)
      expect(voided.countdownEndsAt).toBeNull()
      expect(voided.round).toMatchObject({ suspects: {}, guess: null, confirmed: [] })
      expect(scores(voided)).toEqual(scores(current))
      expect(counts(voided)).toEqual(counts(current))
      expect(voided.boostedPlayerIds).toEqual([])
      const result = projectFor(voided, 'p2').result!
      expect(result).toMatchObject({
        voided: true,
        voidedBy: 'owner',
        items: null,
        guesserId: null,
      })
      expect(result.rows.every((r) => r.points === 0 && r.votedFor === null)).toBe(true)
      expect(leaderboardFor(voided).every((e) => e.roundChange === 0)).toBe(true)
    }
  })

  // Scenario 6, read as agreed: a set counts as used once its items are shown.
  it('frees the item set of a round voided during the countdown, but not later', () => {
    const counting = start(lobby())
    const setId = counting.round!.itemSetId
    const voided = ok(voidRound(counting, 'p1', { round: 1 }))
    expect(voided.usedItemSetIds).not.toContain(setId)
    // The next round may draw the same set: it isn't skipped as the previous round's.
    expect(start(voided, 0).round!.itemSetId).toBe(start(lobby(), 0).round!.itemSetId)
    expect([start(voided, 0), start(voided, 0.9)].map((s) => s.round!.itemSetId)).toContain(setId)

    const clues = endCountdown(start(lobby()), COUNTDOWN_MS)
    const voidedLater = ok(voidRound(clues, 'p1', { round: 1 }))
    expect(voidedLater.usedItemSetIds).toContain(clues.round!.itemSetId)
  })

  it('makes waiting players active', () => {
    const clues = endCountdown(start(lobby()), COUNTDOWN_MS)
    const joined = ok(addPlayer(clues, { id: 'late', handle: 'Late', icon: '🦉' }, 0))
    const voided = ok(voidRound(joined, 'p1', { round: 1 }))
    expect(voided.players.find((p) => p.id === 'late')!.membership).toBe('active')
  })
})

describe('voiding the latest result (ticket 18)', () => {
  // A first round with a wrong vote sets a modifier; a second, revealed round changes it.
  function twoRounds() {
    let { state, guesser, insiders, number } = inVoting()
    const [a, b, c] = insiders as [string, string, string]
    state = ok(confirmChoice(state, guesser, { round: number, index: 0 }))
    state = ok(confirmChoice(state, a, { round: number, playerId: guesser }))
    state = ok(confirmChoice(state, b, { round: number, playerId: c }))
    state = ok(confirmChoice(state, c, { round: number, playerId: guesser }))
    const before = state
    const second = inVoting(before)
    let next = second.state
    for (const id of second.insiders)
      next = ok(confirmChoice(next, id, { round: 2, playerId: second.guesser }))
    next = ok(confirmChoice(next, second.guesser, { round: 2, index: 1 }))
    return { before, after: next }
  }

  // Scenarios 7–9.
  it('takes away its points and restores the selection history from before it', () => {
    const { before, after } = twoRounds()
    expect(before.boostedPlayerIds).not.toEqual([])
    const voided = ok(voidRound(after, 'p1', { round: 2 }))
    expect(voided.phase).toBe('interRound')
    expect(scores(voided)).toEqual(scores(before))
    expect(counts(voided)).toEqual(counts(before))
    expect(voided.boostedPlayerIds).toEqual(before.boostedPlayerIds)
    expect(voided.usedItemSetIds).toEqual(after.usedItemSetIds)

    // Scenarios 15 and 16: the results stay, with 0 points everywhere.
    const result = projectFor(voided, 'p2').result!
    expect(result).toMatchObject({ voided: true, voidedBy: 'owner', items: after.round!.items })
    expect(result.guesserId).toBe(after.round!.guesserId)
    expect(result.rows.every((r) => r.points === 0)).toBe(true)
    expect(result.rows.some((r) => r.votedFor !== null)).toBe(true)
    const board = leaderboardFor(voided)
    expect(board.every((e) => e.roundChange === 0)).toBe(true)
    expect(board.find((e) => e.playerId === 'p2')!.total).toBe(scores(before).p2)
  })

  // Scenario 10.
  it('reverses the round only once', () => {
    const { after } = twoRounds()
    const voided = ok(voidRound(after, 'p1', { round: 2 }))
    expect(voidRound(voided, 'p1', { round: 2 })).toEqual({ ok: false, reason: 'wrong-phase' })
    expect(projectFor(voided, 'p1').actions).not.toContain('voidRound')
  })

  // Scenario 11.
  it('refuses to void an earlier round', () => {
    const { after } = twoRounds()
    expect(voidRound(after, 'p1', { round: 1 })).toEqual({ ok: false, reason: 'wrong-round' })
    const third = start(after)
    expect(voidRound(third, 'p1', { round: 2 })).toEqual({ ok: false, reason: 'wrong-round' })
  })

  it("can't void a round voided for too few votes", () => {
    const { state, number } = inVoting()
    const closed = ok(closeVotingEarly(state, 'p1', { round: number }))
    expect(voidRound(closed, 'p1', { round: number })).toEqual({ ok: false, reason: 'wrong-phase' })
  })
})

describe('leaving mid-round (ticket 18, fix for ticket 17)', () => {
  it("lets a waiting player leave after other players' private choices", () => {
    const { state, guesser, insiders, number } = inVoting()
    const joined = ok(addPlayer(state, { id: 'late', handle: 'Late', icon: '🦉' }, 0))
    const changed = ok(chooseSuspect(joined, insiders[0]!, { round: number, playerId: guesser }))
    const left = ok(leaveSession(changed, 'late', 0))
    expect(left.players.find((p) => p.id === 'late')!.membership).toBe('departed')
    expect(leaveSession(left, 'late', 0)).toEqual({ ok: false, reason: 'departed' })
  })
})
