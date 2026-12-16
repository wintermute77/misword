import { useEffect, useRef } from 'react'
import type { MenuAction, SessionView } from '../shared/protocol.ts'
import { confirmationFor, MENU_LABELS, NO_LONGER_AVAILABLE } from './dialog-text.ts'

// WF-12 (ticket 17): asks the player to confirm an action that can't be undone. It is a native
// modal dialog, so the browser moves focus into it, keeps focus there and makes the page behind
// it inert (Scenario 25). Escape cancels. Its text follows the live view, and its confirm button
// is disabled once the action is no longer available (Scenario 16).
export function ConfirmDialog({
  action,
  view,
  handle,
  onConfirm,
  onClose,
}: {
  action: MenuAction
  view: SessionView
  // The chosen player, for Transfer ownership (ticket 19).
  handle?: string
  onConfirm: () => void
  onClose: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const element = dialog.current!
    element.showModal()
    return () => element.close()
  }, [])

  const isOwner = view.players.some((p) => p.id === view.you && p.isOwner)
  const copy = confirmationFor(action, { isOwner, handle })
  if (!copy) return null
  const available = view.actions.includes(action)

  return (
    <dialog
      ref={dialog}
      className="confirm-dialog"
      aria-labelledby="confirm-title"
      aria-describedby="confirm-text"
      onCancel={(event) => {
        // React closes the dialog by unmounting it.
        event.preventDefault()
        onClose()
      }}
    >
      <h2 id="confirm-title" className="type-heading">
        {MENU_LABELS[action]}
      </h2>
      <p id="confirm-text" className="type-body">
        {copy.text}
      </p>
      {!available && (
        <p className="type-body hint" role="status">
          {NO_LONGER_AVAILABLE}
        </p>
      )}
      <div className="dialog-actions">
        <button className="btn-secondary" onClick={onClose}>
          Cancel
        </button>
        <button
          className={copy.destructive ? 'btn-danger' : 'btn-primary'}
          disabled={!available}
          onClick={onConfirm}
        >
          {copy.confirmLabel}
        </button>
      </div>
    </dialog>
  )
}
