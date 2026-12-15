// Session code validation, shared by the join screen and the server (ticket 04, Scenarios 10–13).
// Codes are exactly four ASCII digits; leading zeros are significant ("0042").

export type CodeError = 'required' | 'not-digits' | 'too-short' | 'too-long'

export type CodeCheck = { ok: true; code: string } | { ok: false; error: CodeError }

export const CODE_LENGTH = 4

export function validateCode(value: unknown): CodeCheck {
  if (typeof value !== 'string' || value.trim() === '') return { ok: false, error: 'required' }
  const code = value.trim()
  if (!/^[0-9]+$/.test(code)) return { ok: false, error: 'not-digits' }
  if (code.length < CODE_LENGTH) return { ok: false, error: 'too-short' }
  if (code.length > CODE_LENGTH) return { ok: false, error: 'too-long' }
  return { ok: true, code }
}
