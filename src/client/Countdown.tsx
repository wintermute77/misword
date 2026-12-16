import { useEffect, useState, type ReactNode } from 'react'

// Minimal WF-05: the countdown over the lobby, worked out from the server's deadline so that
// every player's count ends together. Ticket 10 completes it and moves on to the clues.
export function CountdownOverlay({
  roundNumber,
  endsAt,
  clockOffset,
  menu,
}: {
  roundNumber: number
  endsAt: number
  // Server clock minus this device's clock.
  clockOffset: number
  // The overflow menu button (ticket 17, Scenario 9).
  menu?: ReactNode
}) {
  const remaining = () => Math.max(0, Math.ceil((endsAt - (Date.now() + clockOffset)) / 1000))
  const [seconds, setSeconds] = useState(remaining)

  useEffect(() => {
    const timer = setInterval(() => setSeconds(remaining()), 100)
    return () => clearInterval(timer)
    // remaining() depends only on these props.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [endsAt, clockOffset])

  return (
    <div className="countdown-overlay">
      {menu && <div className="countdown-menu">{menu}</div>}
      <div className="countdown-stage">
        <p className="type-kicker">Round {roundNumber}</p>
        {/* The digits change every second, so only the prompt is announced. */}
        <p className="type-countdown" aria-hidden="true">
          {seconds > 0 ? seconds : ''}
        </p>
        {/* Announced once when the countdown starts (Scenario 16). */}
        <p className="type-heading" role="status">
          <span className="visually-hidden">Round {roundNumber} is starting. </span>
          Get ready!
        </p>
      </div>
    </div>
  )
}
