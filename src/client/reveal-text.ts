// Wording shared by the reveal screen and its tests (ticket 13).

export const VOIDED_TEXT = 'Fewer than two valid votes were cast, so this round has been voided.'

// Round points with a sign; negative points use a real minus sign (Scenario 22).
export const formatPoints = (points: number) =>
  points > 0 ? `+${points}` : points < 0 ? `\u2212${-points}` : '0'
