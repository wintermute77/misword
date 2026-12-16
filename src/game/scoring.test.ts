import { describe, expect, it } from 'vitest'
import type { Round } from './round.ts'
import { scoreRound } from './scoring.ts'

// Ticket 13: scoring. Players a–f; f is the guesser; the target is item 0.
const PLAYERS = ['a', 'b', 'c', 'd', 'e', 'f']
function round(votes: Record<string, string>, guess: number | null, confirmed = PLAYERS): Round {
  return {
    number: 1,
    participants: PLAYERS,
    itemSetId: 'x',
    items: ['A', 'B', 'C', 'D', 'E'],
    targetIndex: 0,
    speakingOrder: PLAYERS,
    guesserId: 'f',
    suspects: votes,
    guess,
    confirmed,
    ownerVoid: null,
    boostedBefore: [],
  }
}

describe('scoreRound', () => {
  // Scenarios 1, 4, 5, 6 and 9: the design document's first worked example.
  it('scores three correct and two incorrect votes with a correct guess', () => {
    const score = scoreRound(round({ a: 'f', b: 'f', c: 'f', d: 'a', e: 'b' }, 0))
    expect(score.points).toEqual({ a: 1, b: 1, c: 1, d: 0, e: 0, f: 1 })
    expect(score).toMatchObject({ voided: false, correctVotes: 3, incorrectVotes: 2 })
  })

  // Scenarios 2 and 10: the second worked example.
  it('scores two correct and three incorrect votes with a wrong guess', () => {
    const score = scoreRound(round({ a: 'f', b: 'f', c: 'a', d: 'a', e: 'b' }, 3))
    expect(score.points).toEqual({ a: 2, b: 2, c: 1, d: 1, e: 1, f: 1 })
  })

  // Scenario 11.
  it('lets the guesser score below zero', () => {
    const score = scoreRound(round({ a: 'f', b: 'f', c: 'f', d: 'f', e: 'f' }, 4))
    expect(score.points.f).toBe(-5)
  })

  // Scenarios 3, 7 and 8: missing votes and a missing guess.
  it('gives nothing for a missing vote, and treats a missing guess as wrong', () => {
    const score = scoreRound(round({ a: 'f', b: 'c' }, null))
    expect(score.points).toEqual({ a: 2, b: 1, c: 0, d: 0, e: 0, f: 0 })
    expect(score.guess).toBeNull()
  })

  // Only confirmed choices count (Design Document, "Voting Phase").
  it('ignores provisional choices that were never confirmed', () => {
    const score = scoreRound(round({ a: 'f', b: 'f', c: 'a' }, 0, ['a', 'b']))
    expect(score.votes).toEqual({ a: 'f', b: 'f' })
    expect(score.guess).toBeNull()
    expect(score.points.f).toBe(-2)
  })

  // Scenario 13.
  it('voids a round with fewer than two valid votes', () => {
    const score = scoreRound(round({ a: 'f', b: 'a' }, 0, ['a', 'f']))
    expect(score.voided).toBe(true)
    expect(Object.values(score.points)).toEqual([0, 0, 0, 0, 0, 0])
  })
})
