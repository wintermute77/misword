// Wording for the session complete screen (ticket 20, Scenarios 12, 14 and 15).

export const NO_ROUNDS_TEXT = 'No rounds were played.'

// "Ana wins!", "Ana and Bea win!", "Ana, Bea and Cal win!". Handles arrive in alphabetical order.
export function winnersLine(handles: readonly string[]): string {
  if (handles.length === 1) return `${handles[0]} wins!`
  return `${handles.slice(0, -1).join(', ')} and ${handles.at(-1)} win!`
}

const plural = (n: number, word: string) => `${n} ${word}${Math.abs(n) === 1 ? '' : 's'}`

// "7 points / 4 rounds", in the singular for 1.
export const scoreLine = (points: number, rounds: number) =>
  `${plural(points, 'point')} / ${plural(rounds, 'round')}`
