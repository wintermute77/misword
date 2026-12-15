import { navigate } from './routing.ts'

// WF-02 layout. Ticket 04 adds the behaviour: code validation, inline errors and joining.
export function JoinPage() {
  return (
    <main className="screen">
      <button className="btn-link type-body back" onClick={() => navigate('/')}>
        ‹ Back
      </button>
      <h1 className="type-heading">Join a session</h1>
      <label className="type-body" htmlFor="session-code">
        Enter your four-digit code
      </label>
      <input
        id="session-code"
        className="code-input type-code"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9]{4}"
        maxLength={4}
      />
      <button className="btn-primary" disabled>
        Join
      </button>
    </main>
  )
}
