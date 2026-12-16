import { useEffect, useRef, type KeyboardEvent, type RefObject } from 'react'
import type { MenuAction } from '../shared/protocol.ts'
import { MENU_LABELS } from './dialog-text.ts'

// The overflow menu's button and list (WF-11). Its open state lives in useSessionMenu, so the menu
// stays open when the screen under it changes. Closes on Escape and on a tap outside.
export function MenuButton({
  actions,
  open,
  setOpen,
  onSelect,
  buttonRef,
}: {
  actions: MenuAction[]
  open: boolean
  setOpen: (open: boolean | ((open: boolean) => boolean)) => void
  onSelect: (action: MenuAction) => void
  buttonRef: RefObject<HTMLButtonElement | null>
}) {
  const root = useRef<HTMLDivElement>(null)
  const items = () => [...(root.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])]

  useEffect(() => {
    if (!open) return
    items()[0]?.focus()
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [open, setOpen])

  // Arrow keys, Home and End move between the options; Escape closes the menu (Scenario 24).
  const onKeyDown = (event: KeyboardEvent) => {
    if (!open) return
    const all = items()
    const at = all.indexOf(document.activeElement as HTMLElement)
    const move: Record<string, number> = {
      ArrowDown: (at + 1) % all.length,
      ArrowUp: (at - 1 + all.length) % all.length,
      Home: 0,
      End: all.length - 1,
    }
    if (event.key in move) {
      event.preventDefault()
      all[move[event.key]!]?.focus()
    } else if (event.key === 'Escape') {
      setOpen(false)
      buttonRef.current?.focus()
    }
  }

  return (
    <div className="overflow" ref={root} onKeyDown={onKeyDown}>
      <button
        ref={buttonRef}
        className="overflow-button"
        aria-label="More"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        …
      </button>
      {open && (
        <div className="overflow-menu" role="menu">
          {actions.map((action) => (
            <button
              key={action}
              role="menuitem"
              className="overflow-item type-body"
              onClick={() => onSelect(action)}
            >
              {MENU_LABELS[action]}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
