import type { Round } from './round.ts'

// Ticket 13: scoring one round (Design Document, "Scoring" and "Voided Rounds").
export interface RoundScore {
  // Fewer than two valid insider votes: no points, and no selection history.
  voided: boolean
  // Every participant's points for the round, 0 for all when voided.
  points: Record<string, number>
  // Valid votes only: confirmed, by an insider, for another participant.
  votes: Record<string, string>
  // The guesser's confirmed item, or null when they made no valid guess.
  guess: number | null
  correctVotes: number
  incorrectVotes: number
}

// Each participant's points as they stand: 0 for everyone once the session owner has voided the
// round, before or after its results (ticket 18). The results and the leaderboard both use this.
export function roundPoints(round: Round): Record<string, number> {
  const { points } = scoreRound(round)
  return round.ownerVoid ? Object.fromEntries(Object.keys(points).map((id) => [id, 0])) : points
}

// The fewest valid insider votes that let a round be scored.
export const MIN_VALID_VOTES = 2

export function scoreRound(round: Round): RoundScore {
  const { guesserId, participants, confirmed } = round
  // Only confirmed choices are valid; provisional ones count as missing.
  const votes: Record<string, string> = {}
  for (const voter of participants) {
    const suspect = round.suspects[voter]
    if (
      voter !== guesserId &&
      confirmed.includes(voter) &&
      suspect !== undefined &&
      suspect !== voter &&
      participants.includes(suspect)
    ) {
      votes[voter] = suspect
    }
  }
  const guess = confirmed.includes(guesserId) ? round.guess : null
  const correctVotes = Object.values(votes).filter((s) => s === guesserId).length
  const incorrectVotes = Object.keys(votes).length - correctVotes
  const voided = Object.keys(votes).length < MIN_VALID_VOTES

  const points: Record<string, number> = {}
  const guessedTarget = guess === round.targetIndex
  for (const id of participants) {
    if (voided) points[id] = 0
    else if (id === guesserId) points[id] = incorrectVotes - correctVotes + (guessedTarget ? 2 : 0)
    else if (!(id in votes)) points[id] = 0
    else points[id] = (votes[id] === guesserId ? 1 : 0) + (guessedTarget ? 0 : 1)
  }
  return { voided, points, votes, guess, correctVotes, incorrectVotes }
}
