import { useCallback, useRef, useState } from 'react'
import { sessionPath } from '../shared/protocol.ts'
import { createSession } from './api.ts'
import { saveCredential } from './credentials.ts'
import { HowToPlay } from './HowToPlay.tsx'
import { navigate } from './routing.ts'

// WF-01. Start a session goes straight to the lobby, with no intermediate screen.
export function LandingPage() {
  const [pending, setPending] = useState(false)
  const [failed, setFailed] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)
  const helpLink = useRef<HTMLButtonElement>(null)
  // One ID per attempt to start, reused on retry, so the server never creates two sessions
  // for one intent (Scenario 6).
  const requestId = useRef<string | null>(null)

  async function start() {
    if (pending) return
    setPending(true)
    setFailed(false)
    requestId.current ??= crypto.randomUUID()
    try {
      const created = await createSession(requestId.current)
      saveCredential(created.sessionId, {
        playerId: created.playerId,
        credential: created.credential,
      })
      requestId.current = null
      navigate(sessionPath(created.sessionId))
    } catch {
      setFailed(true)
      setPending(false)
    }
  }

  const closeHelp = useCallback(() => {
    setHelpOpen(false)
    helpLink.current?.focus()
  }, [])

  return (
    <main className="screen landing">
      <div className="landing-title">
        <h1 className="type-masthead">Misword</h1>
        <p className="type-body tagline">Think fast. Blend in.</p>
      </div>
      <div className="landing-actions">
        <button className="btn-primary" onClick={start} disabled={pending}>
          {pending ? 'Starting…' : 'Start a session'}
        </button>
        <button className="btn-secondary" onClick={() => navigate('/join')}>
          Join a session
        </button>
        {failed && (
          <p role="alert" className="type-body error">
            The session could not be started. Check your connection and try again.
          </p>
        )}
        <button ref={helpLink} className="btn-link type-body" onClick={() => setHelpOpen(true)}>
          How to play
        </button>
      </div>
      {helpOpen && <HowToPlay onClose={closeHelp} />}
    </main>
  )
}
