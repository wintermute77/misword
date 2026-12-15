// Announces short messages to screen readers without moving focus (ticket 02, Scenario 7).
// Pass only public information. Never pass a player's role or the target item, which
// must not be read aloud by default (Scenario 8).
export function LiveAnnouncer({ message }: { message: string }) {
  return (
    <div role="status" aria-live="polite" aria-atomic="true" className="visually-hidden">
      {message}
    </div>
  )
}
