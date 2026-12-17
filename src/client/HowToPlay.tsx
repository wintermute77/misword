import { useEffect, useRef } from 'react'

// Read-only rules summary (ticket 03, Scenario 9). Shows no round information, so the same
// view can open from the overflow menu during a round (ticket 17). The content comes from the
// game design document; no wireframe or ticket defines it.
export function HowToPlay({ onClose }: { onClose: () => void }) {
  const closeButton = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    // Move focus into the dialog. The opener restores focus when it closes.
    closeButton.current?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="overlay">
      <section
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="how-to-play-title"
      >
        <header className="sheet-header">
          <h2 id="how-to-play-title" className="type-heading">
            How to play
          </h2>
          <button ref={closeButton} className="btn-icon" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </header>
        <div className="sheet-body type-body how-to-play-body">
          <p>
            Everyone sees the same five items. One is the secret target. One player is the{' '}
            <strong>guesser</strong>, and doesn't know which item it is. Everyone else is an{' '}
            <strong>insider</strong>, and does.
          </p>
          <h3 className="type-kicker">Each round</h3>
          <ol>
            <li>In the player order shown, each player says one word linked to the target.</li>
            <li>Insiders tap the player they think is the guesser.</li>
            <li>The guesser taps the item they think is the target.</li>
            <li>When the clues are done, everyone confirms their choice. Then all is revealed.</li>
          </ol>
          <h3 className="type-kicker">Scoring</h3>
          <ul>
            <li>
              Insiders score 1 for spotting the guesser, and 1 more if the guesser misses the
              target.
            </li>
            <li>
              The guesser scores 2 for finding the target, plus 1 for each insider who votes for
              someone else, minus 1 for each insider who spots them.
            </li>
          </ul>
          <h3 className="type-kicker">Clue rules</h3>
          <ul>
            <li>One word. Don't say any of the five items, or part of one.</li>
            <li>Don't repeat a clue someone has already given this round.</li>
            <li>No gestures, spelling or secret signals.</li>
            <li>If you disagree about a clue, the session owner has the final say.</li>
          </ul>
        </div>
      </section>
    </div>
  )
}
