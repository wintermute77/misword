import { describe, expect, it } from 'vitest'
import { leaderboardFor } from './leaderboard.ts'
import type { Round } from './round.ts'
import type { Player, SessionState } from './session.ts'

// Ticket 14: the leaderboard.
const player = (
  id: string,
  handle: string,
  score: number,
  extra: Partial<Player> = {},
): Player => ({
  id,
  handle,
  icon: '🦊',
  score,
  joinedAt: 0,
  membership: 'active',
  guesserCount: 0,
  awaySince: null,
  ...extra,
})
// Round 1: a, b and c took part; c was the guesser and found the target; a and b voted for c.
const ROUND: Round = {
  number: 1,
  participants: ['a', 'b', 'c'],
  itemSetId: 'x',
  items: ['A', 'B', 'C', 'D', 'E'],
  targetIndex: 0,
  speakingOrder: ['a', 'b', 'c'],
  guesserId: 'c',
  suspects: { a: 'c', b: 'c' },
  guess: 0,
  confirmed: ['a', 'b', 'c'],
  voided: null,
  boostedBefore: [],
}
const session = (players: Player[], round: Round | null = ROUND) =>
  ({ players, round, phase: 'interRound' }) as unknown as SessionState

describe('leaderboardFor', () => {
  // Scenarios 1, 2 and 3.
  it('ranks by total, shares ranks for ties, and lists ties alphabetically', () => {
    const board = leaderboardFor(
      session([
        player('a', 'zesty Zebra', 8),
        player('b', 'Able Ant', 8),
        player('c', 'Calm Cat', 7),
        player('d', 'Dim Dog', 7),
      ]),
    )
    expect(board.map((e) => [e.handle, e.rank, e.total])).toEqual([
      ['Able Ant', 1, 8],
      ['zesty Zebra', 1, 8],
      ['Calm Cat', 3, 7],
      ['Dim Dog', 3, 7],
    ])
    // The round change: a and b get 1 each; c gets 0 − 2 + 2; d didn't take part.
    expect(Object.fromEntries(board.map((e) => [e.playerId, e.roundChange]))).toEqual({
      a: 1,
      b: 1,
      c: 0,
      d: 0,
    })
  })

  // Scenario 4.
  it('keeps departed players, marked as departed', () => {
    const board = leaderboardFor(
      session([player('a', 'Able Ant', 2), player('b', 'Bold Bee', 5, { membership: 'departed' })]),
    )
    expect(board[0]).toMatchObject({ playerId: 'b', total: 5, departed: true })
    expect(board[1]!.departed).toBe(false)
  })

  // Scenario 5.
  it('gives every player a round change of 0 after a voided round', () => {
    const voided = { ...ROUND, confirmed: ['a', 'c'] }
    const board = leaderboardFor(session([player('a', 'A', 1), player('b', 'B', 1)], voided))
    expect(board.map((e) => e.roundChange)).toEqual([0, 0])
  })
})
