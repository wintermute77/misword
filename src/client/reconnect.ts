// How long to wait before reconnection attempt number `attempt` (1 for the first retry).
// Return the delay in milliseconds, or null to stop retrying. When this returns null, the
// connection status becomes 'failed' and ticket 21's manual Retry takes over.
//
// Context: every deploy drops all sockets at once (ADR 4), so every player in a session
// reconnects at the same moment. Phones also drop sockets when the screen locks.
export function nextReconnectDelay(attempt: number): number | null {
  // TODO(human): choose the backoff schedule.
  void attempt
  return 1000
}
