import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { MenuAction, SessionView } from '../shared/protocol.ts'
import { confirmationFor } from './dialog-text.ts'
import { useSessionMenu } from './SessionMenu.tsx'

afterEach(cleanup)

const view = (actions: MenuAction[], extra: Partial<SessionView> = {}): SessionView => ({
  sessionId: 's1',
  code: '0042',
  phase: 'interRound',
  revision: 20,
  you: 'p1',
  roundNumber: 2,
  inRound: true,
  round: null,
  result: null,
  leaderboard: null,
  countdownEndsAt: null,
  final: null,
  players: [
    {
      id: 'p1',
      membership: 'active',
      handle: 'Bemused Panda',
      icon: '🐼',
      score: 3,
      isOwner: true,
      connected: true,
    },
    {
      id: 'p2',
      membership: 'active',
      handle: 'Puzzled Fox',
      icon: '🦊',
      score: 1,
      isOwner: false,
      connected: true,
    },
  ],
  actions,
  ...extra,
})

function Harness({ view, send }: { view: SessionView; send: (m: unknown) => boolean }) {
  const menu = useSessionMenu(view, send)
  return (
    <>
      <header>{menu.button}</header>
      {menu.overlays}
    </>
  )
}

function show(v: SessionView) {
  const send = vi.fn(() => true)
  const result = render(<Harness view={v} send={send} />)
  const rerender = (next: SessionView) => result.rerender(<Harness view={next} send={send} />)
  return { send, rerender }
}

const more = () => screen.getByRole('button', { name: 'More' })
const choose = (label: string) => {
  fireEvent.click(more())
  fireEvent.click(screen.getByRole('menuitem', { name: label }))
}

const OWNER_INTER_ROUND: MenuAction[] = [
  'howToPlay',
  'showJoinCode',
  'transferOwnership',
  'leaveSession',
  'endSession',
  'returnToLobby',
  'voidRound',
]

describe('overflow menu (ticket 17)', () => {
  // Scenarios 5, 8–11: the menu lists the view's actions, in order, by their names.
  it("lists exactly the player's actions", () => {
    show(view(OWNER_INTER_ROUND))
    fireEvent.click(more())
    expect(screen.getAllByRole('menuitem').map((item) => item.textContent)).toEqual([
      'How to play',
      'Show join code',
      'Transfer ownership',
      'Leave session',
      'End session',
      'Back to lobby',
      'Void round',
    ])
  })

  // Scenario 6.
  it('has no menu button when the player has no actions, as after the session ends', () => {
    show(view([], { phase: 'ended' }))
    expect(screen.queryByRole('button', { name: 'More' })).toBeNull()
  })

  // Scenario 24.
  it('can be used with a keyboard', () => {
    show(view(['howToPlay', 'leaveSession', 'closeVotingEarly', 'voidRound']))
    fireEvent.click(more())
    const items = screen.getAllByRole('menuitem')
    expect(document.activeElement).toBe(items[0])
    fireEvent.keyDown(items[0]!, { key: 'ArrowDown' })
    expect(document.activeElement).toBe(items[1])
    fireEvent.keyDown(items[1]!, { key: 'End' })
    expect(document.activeElement).toBe(items[3])
    fireEvent.keyDown(items[3]!, { key: 'ArrowDown' })
    expect(document.activeElement).toBe(items[0])
    fireEvent.keyDown(items[0]!, { key: 'ArrowUp' })
    expect(document.activeElement).toBe(items[3])
    fireEvent.keyDown(items[3]!, { key: 'Escape' })
    expect(screen.queryByRole('menu')).toBeNull()
    expect(document.activeElement).toBe(more())
  })

  // Scenario 14.
  it('runs Back to lobby at once, with no confirmation', () => {
    const { send } = show(view(OWNER_INTER_ROUND))
    choose('Back to lobby')
    expect(send).toHaveBeenCalledWith({ type: 'returnToLobby', expectedRevision: 20 })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.queryByRole('menu')).toBeNull()
    expect(document.activeElement).toBe(more())
  })

  // Scenario 12.
  it('opens How to play with no round content, and returns focus when it closes', () => {
    const round = {
      number: 2,
      items: ['Candle', 'Lighthouse', 'Campfire', 'Torch', 'Sun'],
      speakingOrder: ['p1', 'p2'],
      role: 'insider' as const,
      targetIndex: 3,
      selectedPlayerId: 'p2',
      selectedItemIndex: null,
      confirmed: false,
      confirmedCount: null,
      left: [],
    }
    show(view(['howToPlay', 'leaveSession'], { phase: 'clues', round, you: 'p2' }))
    choose('How to play')
    const dialog = screen.getByRole('dialog', { name: 'How to play' })
    for (const item of round.items) expect(dialog.textContent).not.toContain(item)
    expect(dialog.textContent).not.toMatch(/you are|your role|target is/i)
    // Feedback ticket 04, Scenario 3.
    expect(dialog.textContent).toContain('In the player order shown')
    expect(dialog.textContent).not.toMatch(/speaking order/i)
    fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(more())
  })
})

describe('join code (feedback ticket 05)', () => {
  // Scenarios 4, 6 and 7.
  it('shows the code with its leading zeros, read digit by digit, and returns focus', () => {
    const { send } = show(view(['howToPlay', 'showJoinCode', 'leaveSession'], { phase: 'clues' }))
    choose('Show join code')
    const dialog = screen.getByRole('dialog', { name: 'Join code' })
    const code = within(dialog).getByText('0042').parentElement!
    // What a screen reader reads: the spaced digits only.
    expect(code.querySelector('[aria-hidden="true"]')!.textContent).toBe('0042')
    expect(code.querySelector('.visually-hidden')!.textContent).toBe('0 0 4 2')
    expect(document.activeElement).toBe(code)
    expect(send).not.toHaveBeenCalled()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(more())
  })

  it('closes on Escape', () => {
    show(view(['howToPlay', 'showJoinCode', 'leaveSession'], { phase: 'clues' }))
    choose('Show join code')
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(more())
  })
})

describe('confirmation dialogs (ticket 17)', () => {
  // Scenarios 13, 17–23: each action's wording and buttons.
  it.each([
    [
      'Leave session',
      'Leave this session? Another player will become the owner if one is available. Your score stays on the leaderboard.',
      'Leave session',
    ],
    [
      'End session',
      'End the session for everyone? The final leaderboard will be displayed.',
      'End session',
    ],
    [
      'Void round',
      'Void this round? No points will be awarded; any points already awarded for this round will be reversed.',
      'Void round',
    ],
  ])('asks before %s', (option, text, confirmLabel) => {
    const { send } = show(view(OWNER_INTER_ROUND))
    choose(option)
    const dialog = screen.getByRole('dialog', { name: option })
    expect(within(dialog).getByText(text)).toBeTruthy()
    expect(within(dialog).getByRole('button', { name: confirmLabel })).toBeTruthy()
    expect(within(dialog).getByRole('button', { name: 'Cancel' })).toBeTruthy()
    expect(send).not.toHaveBeenCalled()
  })

  it('words Close voting early without missing counts, and its button Close voting', () => {
    show(view(['howToPlay', 'leaveSession', 'closeVotingEarly', 'voidRound'], { phase: 'voting' }))
    choose('Close voting early')
    const dialog = screen.getByRole('dialog', { name: 'Close voting early' })
    expect(dialog.textContent).toContain(
      'Close voting early? Unconfirmed responses will not count. Fewer than two valid insider votes voids the round.',
    )
    expect(dialog.textContent).not.toMatch(/\d/)
    expect(within(dialog).getByRole('button', { name: 'Close voting' })).toBeTruthy()
    expect(within(dialog).getByRole('button', { name: 'Cancel' })).toBeTruthy()
  })

  it("uses the member wording for a player who isn't the session owner", () => {
    show(view(['howToPlay', 'leaveSession'], { you: 'p2' }))
    choose('Leave session')
    expect(
      screen.getByText(
        'Leave this session? You will no longer take part. Your score stays on the leaderboard.',
      ),
    ).toBeTruthy()
  })

  // Scenarios 15 and 25.
  it('moves focus into the dialog, and Cancel closes it with no change and returns focus', () => {
    const { send } = show(view(['howToPlay', 'leaveSession'], { you: 'p2' }))
    choose('Leave session')
    const dialog = screen.getByRole('dialog', { name: 'Leave session' })
    expect(dialog.contains(document.activeElement)).toBe(true)
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(send).not.toHaveBeenCalled()
    expect(document.activeElement).toBe(more())
  })

  it('cancels on Escape', () => {
    const { send } = show(view(['howToPlay', 'leaveSession'], { you: 'p2' }))
    choose('Leave session')
    fireEvent(screen.getByRole('dialog'), new Event('cancel', { cancelable: true }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(send).not.toHaveBeenCalled()
  })

  it('sends the request on confirm, from the view showing at that moment', () => {
    const { send, rerender } = show(view(['howToPlay', 'leaveSession'], { you: 'p2' }))
    choose('Leave session')
    rerender(view(['howToPlay', 'leaveSession'], { you: 'p2', revision: 21 }))
    const dialog = screen.getByRole('dialog')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Leave session' }))
    expect(send).toHaveBeenCalledWith({ type: 'leaveSession' })
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  // Ticket 18: the session owner's round actions name the round.
  it.each([
    ['Close voting early', 'Close voting', 'closeVotingEarly'],
    ['Void round', 'Void round', 'voidRound'],
  ])('sends %s for the current round', (option, confirmLabel, type) => {
    const { send } = show(
      view(['howToPlay', 'leaveSession', 'closeVotingEarly', 'voidRound'], { phase: 'voting' }),
    )
    choose(option)
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: confirmLabel }))
    expect(send).toHaveBeenCalledWith({ type, round: 2 })
  })

  // Scenario 16.
  it('follows the session: disables confirm when the action goes, and updates the wording', () => {
    const { rerender } = show(view(OWNER_INTER_ROUND))
    choose('Leave session')
    expect(screen.getByText(/Another player will become the owner/)).toBeTruthy()

    // Ownership passes to p2 while the dialog is open.
    const transferred = view(['howToPlay', 'leaveSession'], { revision: 21 })
    transferred.players = transferred.players.map((p) => ({ ...p, isOwner: p.id === 'p2' }))
    act(() => rerender(transferred))
    expect(screen.getByText(/You will no longer take part/)).toBeTruthy()

    act(() => rerender(view([], { revision: 22, phase: 'ended' })))
    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByRole('button', { name: 'Leave session' })).toHaveProperty(
      'disabled',
      true,
    )
    expect(within(dialog).getByText('This action is no longer available.')).toBeTruthy()
  })
})

// Scenario 22. Ticket 19 adds the chooser that opens this dialog.
it('words Transfer ownership with the chosen handle', () => {
  expect(confirmationFor('transferOwnership', { isOwner: true, handle: 'Puzzled Fox' })).toEqual({
    text: 'Make Puzzled Fox the session owner? You will remain a player.',
    confirmLabel: 'Transfer ownership',
    destructive: false,
  })
})

describe('transfer chooser (ticket 19)', () => {
  const third = {
    id: 'p3',
    membership: 'active' as const,
    handle: 'Jaunty Owl',
    icon: '🦉',
    score: 0,
    isOwner: false,
    connected: true,
  }
  const lobbyView = (players = view([]).players.concat(third), revision = 20) =>
    view(['howToPlay', 'transferOwnership', 'leaveSession'], { phase: 'lobby', players, revision })

  // Scenarios 19, 22 and 25.
  it('lists connected active players, then asks to confirm the chosen one', () => {
    const { send } = show(lobbyView())
    choose('Transfer ownership')
    const chooser = screen.getByRole('dialog', { name: 'Transfer ownership' })
    const choices = within(chooser).getAllByRole('button', { name: /Puzzled Fox|Jaunty Owl/ })
    expect(choices.map((b) => b.textContent)).toEqual(['🦊 Puzzled Fox', '🦉 Jaunty Owl'])
    expect(document.activeElement).toBe(choices[0])
    fireEvent.click(choices[1]!)
    const dialog = screen.getByRole('dialog', { name: 'Transfer ownership' })
    expect(
      within(dialog).getByText('Make Jaunty Owl the session owner? You will remain a player.'),
    ).toBeTruthy()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Transfer ownership' }))
    expect(send).toHaveBeenCalledWith({
      type: 'transferOwnership',
      playerId: 'p3',
      expectedRevision: 20,
    })
  })

  // Scenario 20.
  it('explains an empty chooser', () => {
    const alone = view([]).players.map((p) => ({ ...p, connected: p.id === 'p1' }))
    show(lobbyView(alone))
    choose('Transfer ownership')
    expect(screen.getByText('No other connected players are available.')).toBeTruthy()
    expect(within(screen.getByRole('dialog')).getAllByRole('button')).toHaveLength(1)
  })

  // Scenarios 21 and 22.
  it('goes back to the chooser when the chosen player disconnects', () => {
    const { send, rerender } = show(lobbyView())
    choose('Transfer ownership')
    fireEvent.click(screen.getByRole('button', { name: /Jaunty Owl/ }))
    act(() => rerender(lobbyView(view([]).players.concat({ ...third, connected: false }), 21)))
    expect(
      screen.getByText('That player is no longer connected. Choose another player.'),
    ).toBeTruthy()
    expect(screen.queryByRole('button', { name: /Jaunty Owl/ })).toBeNull()
    expect(screen.getByRole('button', { name: /Puzzled Fox/ })).toBeTruthy()
    expect(send).not.toHaveBeenCalled()
  })
})
