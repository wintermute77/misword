import { useEffect, useRef } from 'react'

// The session code, for the session owner during a round (feedback ticket 05). The round screens
// don't show it, so the owner opens it from the menu when someone wants to join.
export function JoinCodeDialog({ code, onClose }: { code: string; onClose: () => void }) {
  const codeRef = useRef<HTMLParagraphElement>(null)

  useEffect(() => {
    // Focus goes to the code itself, so a screen reader reads it at once (Scenario 6). The
    // menu restores focus to its button when this closes (Scenario 7).
    codeRef.current?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="overlay">
      <section className="sheet" role="dialog" aria-modal="true" aria-labelledby="join-code-title">
        <header className="sheet-header">
          <h2 id="join-code-title" className="type-heading">
            Join code
          </h2>
          <button className="btn-icon" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </header>
        <div className="sheet-body">
          {/* Screen readers get spaced digits, "0 0 4 2", not "forty-two". */}
          <p ref={codeRef} tabIndex={-1} className="type-code session-code">
            <span aria-hidden="true">{code}</span>
            <span className="visually-hidden">{code.split('').join(' ')}</span>
          </p>
        </div>
      </section>
    </div>
  )
}
