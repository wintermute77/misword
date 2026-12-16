import { useEffect, useRef } from 'react'
import { navigate } from './routing.ts'

export const RECONNECTING_TEXT = 'Connection lost. Reconnecting...'
export const UNABLE_TEXT = 'Unable to reconnect.'

// The connection banner (ticket 21, Scenarios 17–20 and 24). It is a modal dialog, so the screen
// behind it, and any dialog already open, stop responding and are hidden from screen readers
// until it closes. Its text is in an alert, so a screen reader announces the lost connection.
export function ConnectionBanner({ failed, onRetry }: { failed: boolean; onRetry: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const element = dialog.current!
    element.showModal()
    return () => element.close()
  }, [])

  return (
    <dialog
      ref={dialog}
      className="connection-banner"
      aria-label="Connection"
      // Escape mustn't uncover the screen while the connection is down.
      onCancel={(event) => event.preventDefault()}
    >
      <p role="alert" className="type-body">
        {failed ? UNABLE_TEXT : RECONNECTING_TEXT}
      </p>
      {failed && (
        <div className="dialog-actions">
          <button className="btn-secondary" onClick={() => navigate('/')}>
            Return home
          </button>
          <button className="btn-primary" onClick={onRetry}>
            Retry
          </button>
        </div>
      )}
    </dialog>
  )
}
