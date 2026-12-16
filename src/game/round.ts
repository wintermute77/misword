import type { ItemSet } from './items.ts'

export interface RoundVoid {
  by: 'owner' | 'departure' | 'disconnection'
  in: 'countdown' | 'clues' | 'voting' | 'interRound'
}

// One round's content. It lives only on the server: projections must never send it before the
// phase allows (target item to insiders only, from the clue phase onwards).
export interface Round {
  number: number
  // Player IDs fixed when the round starts, in join order.
  participants: string[]
  itemSetId: string
  // In the order every player sees them (ticket 08, Scenarios 9 and 10).
  items: string[]
  targetIndex: number
  // Player IDs in speaking order.
  speakingOrder: string[]
  // Chosen by weighted random selection (ticket 09). Only the guesser may learn this before the
  // reveal.
  guesserId: string
  // Provisional choices (ticket 11): each insider's suspect, and the guesser's item index.
  suspects: Record<string, string>
  guess: number | null
  // Participants whose choice is confirmed and locked (ticket 12), in order of confirmation.
  confirmed: string[]
  // Who voided the round, and in which phase, or null (tickets 18 and 19). Rounds voided for
  // too few votes aren't marked: scoring finds them. In 'interRound' means after its results
  // were shown.
  voided: RoundVoid | null
  // The voting modifiers in force before the round was scored, so that voiding its result can
  // restore them (ticket 18, Scenario 8).
  boostedBefore: string[]
}

// Fisher–Yates shuffle with the given random source.
export function shuffle<T>(list: readonly T[], random: () => number): T[] {
  const result = [...list]
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1)) % (i + 1)
    ;[result[i], result[j]] = [result[j]!, result[i]!]
  }
  return result
}

// Sets up a round's content. The target and the speaking order take separate random draws, so
// the speaking order is independent of the target (Scenario 4); the guesser gets its own draw
// in ticket 09.
export function setUpRound(input: {
  number: number
  participants: readonly string[]
  itemSet: ItemSet
  random: { target: () => number; order: () => number }
  guesserId: string
}): Round {
  const count = input.itemSet.items.length
  return {
    number: input.number,
    participants: [...input.participants],
    itemSetId: input.itemSet.id,
    items: [...input.itemSet.items],
    targetIndex: Math.floor(input.random.target() * count) % count,
    speakingOrder: shuffle(input.participants, input.random.order),
    guesserId: input.guesserId,
    suspects: {},
    guess: null,
    confirmed: [],
    voided: null,
    boostedBefore: [],
  }
}
