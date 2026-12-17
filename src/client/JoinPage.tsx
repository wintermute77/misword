import { useRef, useState, type FormEvent } from 'react'
import { sessionPath } from '../shared/protocol.ts'
import { CODE_LENGTH, validateCode } from '../shared/session-code.ts'
import { noteJoin, track } from './analytics.ts'
import { joinSession, resolveCode } from './api.ts'
import { ConsentBanner } from './ConsentBanner.tsx'
import { loadCredential, saveCredential } from './credentials.ts'
import { JOIN_MESSAGES, messageFor } from './join-messages.ts'
import { navigate } from './routing.ts'

// WF-02. One real input, shown as four fixed cells, so paste, the numeric keyboard and
// screen readers work natively while the digits never move.
export function JoinPage() {
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const [focused, setFocused] = useState(false)
  // One ID per join attempt, reused on retry, so a retry never creates a second player.
  const requestId = useRef<string | null>(null)

  function onChange(value: string) {
    const digits = value.replace(/[^0-9]/g, '')
    requestId.current = null
    if (digits.length > CODE_LENGTH) {
      setCode(digits.slice(0, CODE_LENGTH))
      setError(JOIN_MESSAGES['too-long'])
    } else {
      setCode(digits)
      setError(null)
    }
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (pending) return
    const check = validateCode(code)
    if (!check.ok) {
      setError(messageFor(check.error))
      return
    }
    setPending(true)
    setError(null)

    const resolved = await resolveCode(check.code)
    if (!resolved.ok) return failRequest(resolved.error)
    const { sessionId } = resolved.data

    // A device that already belongs to the session is restored, not joined again (Scenario 7).
    if (!loadCredential(sessionId)) {
      requestId.current ??= crypto.randomUUID()
      const joined = await joinSession(sessionId, requestId.current)
      if (!joined.ok) return failRequest(joined.error)
      saveCredential(sessionId, {
        playerId: joined.data.playerId,
        credential: joined.data.credential,
      })
      noteJoin('code')
    }
    navigate(sessionPath(sessionId))
  }

  // A refusal from the server, as opposed to a code that failed the check on this device.
  function failRequest(errorCode: string) {
    track({ event: 'join_failed', method: 'code', reason: errorCode })
    setError(messageFor(errorCode))
    setPending(false)
  }

  return (
    <main className="screen">
      <button className="btn-link type-body back" onClick={() => navigate('/')}>
        ‹ Back
      </button>
      <h1 className="type-heading">Join a game</h1>
      <form className="join-form" onSubmit={onSubmit} noValidate>
        <label className="type-body" htmlFor="session-code">
          Enter your four-digit code
        </label>
        <div className="code-cells">
          {/* The visible digits. The input below holds the real value but draws nothing, so
              the digits can't shift when the input scrolls its text. */}
          <div className="code-digits type-code" aria-hidden="true">
            {Array.from({ length: CODE_LENGTH }, (_, i) => (
              <span
                key={i}
                className={
                  focused && i === Math.min(code.length, CODE_LENGTH - 1)
                    ? 'code-digit is-next'
                    : 'code-digit'
                }
              >
                {code[i] ?? ''}
              </span>
            ))}
          </div>
          <input
            id="session-code"
            className="code-input"
            inputMode="numeric"
            autoComplete="one-time-code"
            value={code}
            onChange={(e) => onChange(e.target.value)}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? 'join-error' : undefined}
          />
        </div>
        {error && (
          <p id="join-error" role="alert" className="type-body error">
            {error}
          </p>
        )}
        <button className="btn-primary" type="submit" disabled={pending}>
          {pending ? 'Joining…' : 'Join'}
        </button>
      </form>
      <ConsentBanner />
    </main>
  )
}
