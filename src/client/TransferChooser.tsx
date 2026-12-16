import { useEffect, useRef } from 'react'
import { animalName } from '../game/identity.ts'
import type { SessionView } from '../shared/protocol.ts'
import { MENU_LABELS, NO_ELIGIBLE_PLAYERS } from './dialog-text.ts'
import { transferCandidates } from './transfer.ts'

// WF-12's chooser (ticket 19, Scenarios 19–22 and 25): a modal dialog listing the players who can
// become the session owner. Each is a button, so the keyboard reaches and chooses them.
export function TransferChooser({
  view,
  notice,
  onChoose,
  onClose,
}: {
  view: SessionView
  // Shown when the chosen player disconnected before the transfer was confirmed.
  notice: string | null
  onChoose: (playerId: string) => void
  onClose: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const element = dialog.current!
    element.showModal()
    return () => element.close()
  }, [])

  const candidates = transferCandidates(view)

  return (
    <dialog
      ref={dialog}
      className="confirm-dialog"
      aria-labelledby="transfer-title"
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
    >
      <h2 id="transfer-title" className="type-heading">
        {MENU_LABELS.transferOwnership}
      </h2>
      {notice && (
        <p className="type-body error" role="alert">
          {notice}
        </p>
      )}
      {candidates.length === 0 ? (
        <p className="type-body hint">{NO_ELIGIBLE_PLAYERS}</p>
      ) : (
        <ul className="transfer-list">
          {candidates.map((p) => (
            <li key={p.id}>
              <button className="transfer-choice type-body" onClick={() => onChoose(p.id)}>
                <span className="player-icon" role="img" aria-label={animalName(p.icon)}>
                  {p.icon}
                </span>{' '}
                {p.handle}
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="dialog-actions single">
        <button className="btn-secondary" onClick={onClose}>
          Cancel
        </button>
      </div>
    </dialog>
  )
}
