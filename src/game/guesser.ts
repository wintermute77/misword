import type { SessionState } from './session.ts'

// Weighted random selection of the guesser (design document, "Guesser Selection"; ticket 09):
//   weight = decay ^ guesserCount × votingModifier
// Internal settings, kept here so playtesting changes are a one-line edit.
export const GUESSER_WEIGHTING = {
  decay: 0.5,
  // For an insider who voted for the wrong player in the immediately preceding completed round.
  wrongVoteModifier: 1.25,
}
export type GuesserWeighting = typeof GUESSER_WEIGHTING

export function selectionWeight(
  player: { id: string; guesserCount: number },
  boostedPlayerIds: readonly string[],
  weighting: GuesserWeighting = GUESSER_WEIGHTING,
): number {
  const modifier = boostedPlayerIds.includes(player.id) ? weighting.wrongVoteModifier : 1
  return weighting.decay ** player.guesserCount * modifier
}

// Each weight's share of the total: the exact chance of selection (Scenario 11).
export function selectionChances(weights: readonly number[]): number[] {
  const total = weights.reduce((sum, w) => sum + w, 0)
  return weights.map((w) => w / total)
}

// Maps one draw in [0, 1) onto the cumulative weights, so each index's chance is proportional
// to its weight.
export function pickWeighted(weights: readonly number[], random: () => number): number {
  if (weights.length === 0) throw new Error('Nothing to pick from')
  const total = weights.reduce((sum, w) => sum + w, 0)
  let point = random() * total
  for (let i = 0; i < weights.length; i++) {
    point -= weights[i]!
    if (point < 0) return i
  }
  // Floating-point rounding can leave a tiny remainder: it belongs to the last index.
  return weights.length - 1
}

// Chooses the guesser from the round's participants only (Scenario 12). Every participant keeps
// a chance, including last round's guesser (Scenarios 13 and 14).
export function chooseGuesser(
  participants: readonly string[],
  state: Pick<SessionState, 'players' | 'boostedPlayerIds'>,
  random: () => number,
  weighting: GuesserWeighting = GUESSER_WEIGHTING,
): string {
  const weights = participants.map((id) => {
    const player = state.players.find((p) => p.id === id)
    if (!player) throw new Error(`Unknown participant ${id}`)
    return selectionWeight(player, state.boostedPlayerIds, weighting)
  })
  return participants[pickWeighted(weights, random)]!
}

// After a round completes without being voided (ticket 13 calls this): the guesser's count rises
// by one, and the insiders whose valid vote named the wrong player get the modifier for the next
// round. Correct votes, missing votes, the guesser and non-participants never get it
// (Scenarios 2 and 5–9). votes maps each insider who made a valid vote to the player they named.
export function recordCompletedRound(
  state: SessionState,
  outcome: { guesserId: string; participants: readonly string[]; votes: Record<string, string> },
): SessionState {
  const boostedPlayerIds = Object.entries(outcome.votes)
    .filter(
      ([voter, suspect]) =>
        voter !== outcome.guesserId &&
        outcome.participants.includes(voter) &&
        suspect !== outcome.guesserId,
    )
    .map(([voter]) => voter)
  return {
    ...state,
    boostedPlayerIds,
    players: state.players.map((p) =>
      p.id === outcome.guesserId ? { ...p, guesserCount: p.guesserCount + 1 } : p,
    ),
  }
}

// After a round is voided (ticket 18 calls this): no modifier applies to the next round
// (Scenario 10), and no guesser count changes (Scenario 3).
export const recordVoidedRound = (state: SessionState): SessionState => ({
  ...state,
  boostedPlayerIds: [],
})
