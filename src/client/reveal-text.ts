// Wording shared by the reveal screen and its tests (ticket 13).

export const VOIDED_TEXT = 'Fewer than two valid votes were cast, so this round has been voided.'

// Ticket 18, Scenarios 14 and 16.
export const OWNER_VOIDED_TEXT = 'The session owner voided this round. No points were awarded.'
export const OWNER_VOIDED_AFTER_TEXT =
  'The session owner voided this round. Its points have been removed.'

// The notice for a voided result. A result that still holds its items was voided after it was
// shown (ticket 18).
export function voidedText(result: { voidedBy: 'votes' | 'owner' | null; items: unknown }) {
  if (result.voidedBy === 'votes') return VOIDED_TEXT
  if (result.voidedBy === 'owner') {
    return result.items === null ? OWNER_VOIDED_TEXT : OWNER_VOIDED_AFTER_TEXT
  }
  return null
}

// Round points with a sign; negative points use a real minus sign (Scenario 22).
export const formatPoints = (points: number) =>
  points > 0 ? `+${points}` : points < 0 ? `\u2212${-points}` : '0'
