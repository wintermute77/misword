// The player's resume credential for each session, stored on the device (ticket 03, Scenario 11).
// It is never put in a URL or shared (ADR 9).

export interface StoredCredential {
  playerId: string
  credential: string
}

const key = (sessionId: string) => `misword:session:${sessionId}`

export function saveCredential(sessionId: string, value: StoredCredential): void {
  try {
    localStorage.setItem(key(sessionId), JSON.stringify(value))
  } catch {
    // Storage can be unavailable (for example, some private modes). The session still works
    // until the page is closed; resuming after a refresh needs storage.
  }
}

export function loadCredential(sessionId: string): StoredCredential | null {
  try {
    const raw = localStorage.getItem(key(sessionId))
    if (!raw) return null
    const value = JSON.parse(raw) as Partial<StoredCredential>
    return typeof value.playerId === 'string' && typeof value.credential === 'string'
      ? { playerId: value.playerId, credential: value.credential }
      : null
  } catch {
    return null
  }
}

// After the player leaves the session, its credential no longer works (ticket 15).
export function forgetCredential(sessionId: string): void {
  try {
    localStorage.removeItem(key(sessionId))
  } catch {
    // Nothing stored, or storage unavailable.
  }
}
