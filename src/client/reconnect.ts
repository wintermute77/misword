// How long to wait before reconnection attempt number `attempt` (1 for the first retry).
// Return the delay in milliseconds, or null to stop retrying. When this returns null, the
// connection status becomes 'failed' and ticket 21's manual Retry takes over.
//
// Context: every deploy drops all sockets at once (ADR 4), so every player in a session
// reconnects at the same moment. Phones also drop sockets when the screen locks.

const BASE_DELAY_MS = 500
const MAX_DELAY_MS = 10_000
// At most about 45 seconds of retrying in total: well inside the 2-minute permanent-disconnect rule,
// which leaves time for a manual Retry.
const MAX_ATTEMPTS = 8

// Exponential backoff with "equal jitter": half of each delay is fixed, half is random.
// The fixed half keeps retries spaced out; the random half stops a table of phones
// retrying in step after a deploy.
export function nextReconnectDelay(
  attempt: number,
  random: () => number = Math.random,
): number | null {
  if (attempt < 1 || attempt > MAX_ATTEMPTS) return null
  const ceiling = Math.min(MAX_DELAY_MS, BASE_DELAY_MS * 2 ** (attempt - 1))
  return Math.round(ceiling / 2 + random() * (ceiling / 2))
}
