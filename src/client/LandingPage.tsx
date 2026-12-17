import { useCallback, useRef, useState } from 'react'
import { sessionPath } from '../shared/protocol.ts'
import { analyticsConfigured, track } from './analytics.ts'
import { createSession } from './api.ts'
import { ConsentBanner } from './ConsentBanner.tsx'
import logoUrl from './assets/misword-logo.svg'
import { saveCredential } from './credentials.ts'
import { HowToPlay } from './HowToPlay.tsx'
import { landingNotice, navigate } from './routing.ts'

// WF-01. Start a game goes straight to the lobby, with no intermediate screen.
export function LandingPage() {
  const [pending, setPending] = useState(false)
  const [failed, setFailed] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)
  const [privacyOpen, setPrivacyOpen] = useState(false)
  // Browsers differ in how they show alt text for a broken image, so a failed logo is swapped
  // for the name as text (feedback ticket 01, Scenario 3).
  const [logoFailed, setLogoFailed] = useState(false)
  // Why the player is here, when a stored session couldn't be resumed (ticket 21).
  const [notice] = useState(landingNotice)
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
      track({ event: 'session_start' })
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
      {/* The logo replaces the title and the old strapline (feedback ticket 01). Its alt text
          names the heading for screen readers. The strapline below it was a later request. */}
      <div className="landing-title">
        <h1 className="type-masthead landing-heading">
          {logoFailed ? (
            'Misword'
          ) : (
            <img
              className="landing-logo"
              src={logoUrl}
              alt="Misword"
              width={1510}
              height={662}
              onError={() => setLogoFailed(true)}
            />
          )}
        </h1>
        <p className="landing-strapline">A game of word association and deduction</p>
      </div>
      {notice && (
        <p role="alert" className="type-body landing-notice">
          {notice}
        </p>
      )}
      <div className="landing-actions">
        <button className="btn-primary" onClick={start} disabled={pending}>
          {pending ? 'Starting…' : 'Start a game'}
        </button>
        <button className="btn-secondary" onClick={() => navigate('/join')}>
          Join a game
        </button>
        {failed && (
          <p role="alert" className="type-body error">
            The session could not be started. Check your connection and try again.
          </p>
        )}
        <button
          ref={helpLink}
          className="btn-link type-body"
          onClick={() => {
            setHelpOpen(true)
            track({ event: 'how_to_play_open', source: 'landing' })
          }}
        >
          How to play
        </button>
        {analyticsConfigured() && (
          <button
            className="btn-link type-body landing-privacy"
            onClick={() => setPrivacyOpen(true)}
          >
            Privacy
          </button>
        )}
      </div>
      <ConsentBanner open={privacyOpen} onClose={() => setPrivacyOpen(false)} />
      {helpOpen && <HowToPlay onClose={closeHelp} />}
    </main>
  )
}
