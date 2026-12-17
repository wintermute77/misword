import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import type { ClientMessage, MenuAction, SessionView } from '../shared/protocol.ts'
import { ConfirmDialog } from './ConfirmDialog.tsx'
import { CHOSEN_DISCONNECTED, UNCONFIRMED } from './dialog-text.ts'
import { track } from './analytics.ts'
import { HowToPlay } from './HowToPlay.tsx'
import { JoinCodeDialog } from './JoinCodeDialog.tsx'
import { MenuButton } from './MenuButton.tsx'
import { transferCandidates } from './transfer.ts'
import { TransferChooser } from './TransferChooser.tsx'

type Overlay =
  | { kind: 'howToPlay' }
  | { kind: 'joinCode' }
  // targetId: the player chosen to become the session owner, for Transfer ownership.
  | { kind: 'confirm'; action: MenuAction; targetId?: string }
  | { kind: 'transfer'; notice: string | null }

export type SessionMenu = {
  // The "More" button, for the screen's status bar. Null when the player has no actions.
  button: ReactNode
  // How to play and the confirmation dialog. LobbyPage renders them once, above every screen,
  // so an open dialog stays open and follows the session when the phase changes.
  overlays: ReactNode
  // Opens the confirmation for an action from outside the menu, such as the waiting screen's
  // Leave session button. Focus returns to `from` when it closes.
  confirm: (action: MenuAction, from: HTMLElement | null) => void
}

// The request each confirmed action sends.
function intentFor(
  action: MenuAction,
  view: SessionView,
  targetId: string | undefined,
): ClientMessage | null {
  switch (action) {
    case 'transferOwnership':
      return targetId
        ? { type: 'transferOwnership', playerId: targetId, expectedRevision: view.revision }
        : null
    case 'leaveSession':
      return { type: 'leaveSession' }
    case 'endSession':
      return { type: 'endSession', expectedRevision: view.revision }
    case 'closeVotingEarly':
    case 'voidRound':
      // They name the round (ticket 18).
      return { type: action, round: view.roundNumber }
    default:
      return null
  }
}

// WF-11 (ticket 17): the overflow menu. It lists exactly the actions in the player's view, which
// the server works out for the phase and the player's role.
export function useSessionMenu(
  view: SessionView | null,
  send: (message: ClientMessage) => boolean,
): SessionMenu {
  const [open, setOpen] = useState(false)
  const [overlay, setOverlay] = useState<Overlay | null>(null)
  const button = useRef<HTMLButtonElement>(null)
  const returnTo = useRef<HTMLElement | null>(null)

  // Focus goes back once the overlay has gone: the page behind a modal dialog can't take focus.
  // If the screen has changed meanwhile, the menu button on the new screen takes it.
  useEffect(() => {
    if (overlay || !returnTo.current) return
    const target = returnTo.current?.isConnected ? returnTo.current : button.current
    returnTo.current = null
    target?.focus()
  }, [overlay])

  const close = useCallback(() => setOverlay(null), [])

  // If the chosen player disconnects before the transfer is confirmed, the chooser comes back
  // with the players still available (ticket 19, Scenarios 21 and 22).
  const targetId = overlay?.kind === 'confirm' ? overlay.targetId : undefined
  const targetGone =
    targetId !== undefined &&
    view !== null &&
    !transferCandidates(view).some((p) => p.id === targetId)
  const shown: Overlay | null = targetGone
    ? { kind: 'transfer', notice: CHOSEN_DISCONNECTED }
    : overlay

  const select = (action: MenuAction) => {
    setOpen(false)
    returnTo.current = button.current
    if (action === 'howToPlay') {
      setOverlay({ kind: 'howToPlay' })
      track({ event: 'how_to_play_open', source: 'menu' })
    } else if (action === 'showJoinCode') setOverlay({ kind: 'joinCode' })
    else if (action === 'transferOwnership') setOverlay({ kind: 'transfer', notice: null })
    else if (!UNCONFIRMED.has(action)) setOverlay({ kind: 'confirm', action })
    else if (view) {
      send({ type: 'returnToLobby', expectedRevision: view.revision })
      button.current?.focus()
    }
  }

  const confirm = useCallback((action: MenuAction, from: HTMLElement | null) => {
    returnTo.current = from
    setOverlay({ kind: 'confirm', action })
  }, [])

  return {
    button:
      view && view.actions.length > 0 ? (
        <MenuButton
          actions={view.actions}
          open={open}
          setOpen={setOpen}
          onSelect={select}
          buttonRef={button}
        />
      ) : null,
    overlays: (
      <>
        {overlay?.kind === 'howToPlay' && <HowToPlay onClose={close} />}
        {overlay?.kind === 'joinCode' && view && (
          <JoinCodeDialog code={view.code} onClose={close} />
        )}
        {shown?.kind === 'transfer' && view && (
          <TransferChooser
            view={view}
            notice={shown.notice}
            onClose={close}
            onChoose={(id) =>
              setOverlay({ kind: 'confirm', action: 'transferOwnership', targetId: id })
            }
          />
        )}
        {shown?.kind === 'confirm' && view && (
          <ConfirmDialog
            action={shown.action}
            view={view}
            handle={view.players.find((p) => p.id === shown.targetId)?.handle}
            onClose={close}
            onConfirm={() => {
              const intent = intentFor(shown.action, view, shown.targetId)
              if (intent) send(intent)
              close()
            }}
          />
        )}
      </>
    ),
    confirm,
  }
}
