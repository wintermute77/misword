// Wording shared by the reveal screen and its tests (ticket 13).

export const VOIDED_TEXT = 'Fewer than two valid votes were cast, so this round has been voided.'

// Ticket 18, Scenarios 14 and 16.
export const OWNER_VOIDED_TEXT = 'The session owner voided this round. No points were awarded.'
export const OWNER_VOIDED_AFTER_TEXT =
  'The session owner voided this round. Its points have been removed.'
// Ticket 19: a guesser left, a participant left during the countdown, or ownership had to pass to
// a waiting player.
export const DEPARTURE_VOIDED_TEXT =
  'A player left, so this round has been voided. No points were awarded.'
// Ticket 21: the guesser's connection was lost for 2 minutes during the round.
export const DISCONNECTION_VOIDED_TEXT =
  'A player lost their connection, so this round has been voided. No points were awarded.'

// The notice for a voided result. A result that still holds its items was voided after it was
// shown (ticket 18).
export function voidedText(result: {
  voidedBy: 'votes' | 'owner' | 'departure' | 'disconnection' | null
  items: unknown
}) {
  if (result.voidedBy === 'votes') return VOIDED_TEXT
  if (result.voidedBy === 'departure') return DEPARTURE_VOIDED_TEXT
  if (result.voidedBy === 'disconnection') return DISCONNECTION_VOIDED_TEXT
  if (result.voidedBy === 'owner') {
    return result.items === null ? OWNER_VOIDED_TEXT : OWNER_VOIDED_AFTER_TEXT
  }
  return null
}

// The line under "<name> was the guesser" (feedback ticket 09, Scenarios 1–3). `guess` is the
// item the guesser chose, or null if they made no guess.
export function guessText(guess: string | null, correct: boolean): string {
  if (guess === null) return 'They did not make a guess'
  return `They ${correct ? 'correctly' : 'incorrectly'} guessed ${guess}`
}

// The votes line, counting correct votes (feedback ticket 09, Scenarios 4 and 5).
export function votesText(correct: number, total: number): string {
  const verbPhrase = (total: number) => (total === 1 ? 'vote was' : 'votes were')
  return `${correct} of ${total} ${verbPhrase(total)} correct`
}

// Round points with a sign; negative points use a real minus sign (Scenario 22).
export const formatPoints = (points: number) =>
  points > 0 ? `+${points}` : points < 0 ? `\u2212${-points}` : '0'
