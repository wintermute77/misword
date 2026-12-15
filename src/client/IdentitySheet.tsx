import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ANIMALS, MAX_HANDLE_LENGTH, checkIdentity } from '../game/identity.ts'
import type { PlayerView, SessionView } from '../shared/protocol.ts'
import type { RequestResult } from './useSessionSocket.ts'

// Agreed wording (plan/04-identity-sheet.md).
const MESSAGES: Record<string, string> = {
  required: 'Enter a handle.',
  'too-long': 'Handles can be up to 20 characters.',
  taken: 'Another player is already using that handle.',
  'unsupported-icon': 'Choose one of the icons shown.',
  'not-allowed': "You can't change your identity during a round you're playing in.",
  network: "Couldn't save. Check your connection and try again.",
}
const messageFor = (reason: string) => MESSAGES[reason] ?? MESSAGES.network!

export type SaveIdentity = (identity: { handle: string; icon: string }) => Promise<RequestResult>

// WF-04. The caller returns focus to whatever opened the sheet when it closes.
export function IdentitySheet({
  view,
  me,
  save,
  onClose,
}: {
  view: SessionView
  me: PlayerView
  save: SaveIdentity
  onClose: () => void
}) {
  const [handle, setHandle] = useState(me.handle)
  const [icon, setIcon] = useState(me.icon)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const handleField = useRef<HTMLInputElement>(null)

  useEffect(() => {
    handleField.current?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  // The field stops at the limit, so reaching it is the only way to exceed it (Scenario 18).
  const atLimit = handle.length >= MAX_HANDLE_LENGTH
  const shown = error ?? (atLimit ? MESSAGES['too-long']! : null)

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (saving) return
    const checked = checkIdentity(view, me.id, { handle, icon }, view.inRound)
    if (!checked.ok) {
      setError(messageFor(checked.reason))
      return
    }
    setSaving(true)
    setError(null)
    const result = await save(checked.identity)
    if (result.ok) {
      onClose()
      return
    }
    // The sheet keeps the player's input after a failure (Scenarios 14 and 15).
    setError(messageFor(result.reason))
    setSaving(false)
  }

  return (
    <div className="overlay">
      <section className="sheet" role="dialog" aria-modal="true" aria-labelledby="identity-title">
        <header className="sheet-header">
          <h2 id="identity-title" className="type-heading">
            Your identity
          </h2>
          <button className="btn-icon" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </header>
        <form className="identity-form" onSubmit={onSubmit} noValidate>
          <label className="type-kicker" htmlFor="identity-handle">
            Handle
          </label>
          <input
            id="identity-handle"
            ref={handleField}
            className="text-field type-body"
            value={handle}
            maxLength={MAX_HANDLE_LENGTH}
            autoComplete="off"
            onChange={(e) => {
              setHandle(e.target.value)
              setError(null)
            }}
            aria-invalid={error ? true : undefined}
            aria-describedby={shown ? 'identity-error' : undefined}
          />
          {shown && (
            <p
              id="identity-error"
              role="alert"
              className={error ? 'type-body error' : 'type-body hint'}
            >
              {shown}
            </p>
          )}
          <fieldset className="icon-choices">
            <legend className="type-kicker">Choose icon</legend>
            {ANIMALS.map((animal) => (
              <label key={animal.emoji} className="icon-choice">
                <input
                  type="radio"
                  name="identity-icon"
                  value={animal.emoji}
                  checked={icon === animal.emoji}
                  onChange={() => {
                    setIcon(animal.emoji)
                    setError(null)
                  }}
                  aria-label={animal.name}
                />
                <span aria-hidden="true">{animal.emoji}</span>
              </label>
            ))}
          </fieldset>
          <button className="btn-primary" type="submit" disabled={saving}>
            {saving ? 'Saving…' : 'Save'}
          </button>
        </form>
      </section>
    </div>
  )
}
