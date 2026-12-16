import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { PlayerView, RoundView, SessionView } from '../shared/protocol.ts'
import { CONFIRM_FAILED, RoundScreen } from './RoundScreen.tsx'
import type { RequestResult } from './useSessionSocket.ts'

// Ticket 11: the clue screens (WF-06A, WF-06B), and the same screen during voting.

const HANDLES = ['Grumpy Tiger', 'Puzzled Panda', 'Jaunty Fox', 'Noble Owl']
const ICONS = ['🐯', '🐼', '🦊', '🦉']
const player = (n: number): PlayerView => ({
  id: `p${n}`,
  membership: 'active',
  handle: HANDLES[n - 1]!,
  icon: ICONS[n - 1]!,
  score: 0,
  isOwner: n === 1,
  connected: true,
})
const ITEMS = ['Castle', 'Prison', 'Palace', 'Fortress', 'A very long item label for wrapping']
// Speaking order p3, p1, p2, p4: p1 speaks 2nd.
const roundFor = (role: RoundView['role'], extra: Partial<RoundView> = {}): RoundView => ({
  number: 4,
  items: ITEMS,
  speakingOrder: ['p3', 'p1', 'p2', 'p4'],
  role,
  targetIndex: role === 'insider' ? 0 : null,
  selectedPlayerId: null,
  selectedItemIndex: null,
  confirmed: false,
  confirmedCount: null,
  left: [],
  ...extra,
})
const viewFor = (round: RoundView, extra: Partial<SessionView> = {}): SessionView => ({
  sessionId: 's1',
  code: '0042',
  phase: 'clues',
  revision: 10,
  you: 'p1',
  roundNumber: round.number,
  inRound: true,
  round,
  result: null,
  leaderboard: null,
  countdownEndsAt: null,
  final: null,
  actions: ['howToPlay'],
  players: [1, 2, 3, 4].map(player),
  ...extra,
})

function show(
  round: RoundView,
  extra: Partial<SessionView> = {},
  reply: () => Promise<RequestResult> = () => new Promise(() => {}),
) {
  const send = vi.fn(() => true)
  const request = vi.fn(reply)
  const screenFor = (r: RoundView, e: Partial<SessionView>) => (
    <RoundScreen view={viewFor(r, e)} round={r} send={send} request={request} />
  )
  const result = render(screenFor(round, extra))
  const rerender = (r: RoundView, e: Partial<SessionView> = {}) =>
    result.rerender(screenFor(r, { ...extra, ...e }))
  return { send, request, rerender, container: result.container }
}
// The items list has no heading (feedback ticket 03): it is the first list on the screen.
const itemRows = () => within(screen.getAllByRole('list')[0]!).getAllByRole('listitem')
const orderRows = () =>
  within(screen.getByRole('heading', { name: 'Player order' }).parentElement!).getAllByRole(
    'listitem',
  )

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

describe('insider screen', () => {
  // Scenarios 12, 13 and 17.
  it('shows the insider wording, the target badge, and guidance above the player order', () => {
    show(roundFor('insider'))
    expect(screen.getByText('You are an insider')).toBeTruthy()
    // Feedback ticket 03, Scenario 2.
    expect(
      screen.getByText('Think of a word that links to the highlighted target word'),
    ).toBeTruthy()
    expect(within(itemRows()[0]!).getByText('Target')).toBeTruthy()
    expect(itemRows()[0]!.className).toContain('is-target')
    const guidance = screen.getByText('Tap to select suspect')
    const list = screen.getByRole('radiogroup', { name: 'Player order' })
    expect(guidance.compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    // The items are not options for an insider.
    expect(screen.getAllByRole('radiogroup')).toHaveLength(1)
  })

  // Scenarios 18, 19 and 20.
  it('chooses and changes a suspect, but never themselves', () => {
    const { send, rerender } = show(roundFor('insider'))
    fireEvent.click(screen.getByRole('radio', { name: /Puzzled Panda/ }))
    expect(send).toHaveBeenLastCalledWith({ type: 'chooseSuspect', round: 4, playerId: 'p2' })
    expect(orderRows()[2]!.className).toContain('is-selected')
    expect(within(orderRows()[2]!).getByText('Selected')).toBeTruthy()

    // The server confirms; then the insider changes their mind.
    rerender(roundFor('insider', { selectedPlayerId: 'p2' }), { revision: 11 })
    fireEvent.click(screen.getByRole('radio', { name: /Jaunty Fox/ }))
    expect(orderRows()[0]!.className).toContain('is-selected')
    expect(orderRows()[2]!.className).not.toContain('is-selected')

    expect(screen.getByRole('radio', { name: /Grumpy Tiger/ })).toHaveProperty('disabled', true)
  })

  it('puts the old choice back when the server does not confirm a tap', () => {
    vi.useFakeTimers()
    show(roundFor('insider', { selectedPlayerId: 'p2' }))
    fireEvent.click(screen.getByRole('radio', { name: /Jaunty Fox/ }))
    expect(orderRows()[0]!.className).toContain('is-selected')
    act(() => vi.advanceTimersByTime(3000))
    expect(orderRows()[2]!.className).toContain('is-selected')
    expect(orderRows()[0]!.className).not.toContain('is-selected')
  })
})

describe('guesser screen', () => {
  // Scenarios 14, 15 and 17.
  it('shows the guesser wording above the items, and no target', () => {
    show(roundFor('guesser'))
    expect(screen.getByText('You are the guesser')).toBeTruthy()
    // Feedback ticket 03, Scenario 3: the role subtitle replaces the items guidance.
    const guidance = screen.getByText('Guess the target word, and think of a word that links to it')
    expect(screen.queryByText('Tap to select target')).toBeNull()
    expect(screen.queryByText('Target')).toBeNull()
    // The list keeps its name for screen readers, without a visible heading.
    const list = screen.getByRole('radiogroup', { name: 'Items' })
    expect(guidance.compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  // Scenarios 21, 22 and 23.
  it('chooses and changes an item; the speaking order has no options', () => {
    const { send, rerender } = show(roundFor('guesser'))
    fireEvent.click(screen.getByRole('radio', { name: /Palace/ }))
    expect(send).toHaveBeenLastCalledWith({ type: 'chooseItem', round: 4, index: 2 })
    expect(itemRows()[2]!.className).toContain('is-selected')
    rerender(roundFor('guesser', { selectedItemIndex: 2 }), { revision: 11 })
    fireEvent.click(screen.getByRole('radio', { name: /Fortress/ }))
    expect(itemRows()[3]!.className).toContain('is-selected')
    expect(itemRows()[2]!.className).not.toContain('is-selected')
    expect(within(orderRows()[0]!).queryByRole('radio')).toBeNull()
    expect(screen.getAllByRole('radiogroup')).toHaveLength(1)
  })
})

describe('both roles', () => {
  // The shape of a screen: every element's tag-independent class list, in document order,
  // without state classes (is-target, is-selected, is-me).
  const shape = (container: HTMLElement) =>
    [...container.querySelectorAll('*')]
      .map((el) => [...el.classList].filter((c) => !c.startsWith('is-')).join('.'))
      .join(' ')

  // Scenarios 16 and 27.
  it('have the same structure, and a choice adds or removes nothing', () => {
    const insider = shape(show(roundFor('insider')).container)
    cleanup()
    const guesser = shape(show(roundFor('guesser')).container)
    cleanup()
    const chosen = shape(show(roundFor('guesser', { selectedItemIndex: 1 })).container)
    expect(insider).toBe(guesser)
    expect(chosen).toBe(guesser)
  })

  // Scenario 16: a numbered speaking order with your own position.
  it('number the speaking order and show your position', () => {
    show(roundFor('guesser'))
    expect(orderRows().map((r) => r.querySelector('.choice-number')?.textContent)).toEqual([
      '1.',
      '2.',
      '3.',
      '4.',
    ])
    expect(within(orderRows()[1]!).getByText('Grumpy Tiger (you)')).toBeTruthy()
    expect(within(orderRows()[1]!).getByText('2nd')).toBeTruthy()
  })

  // Scenarios 24 and 25.
  it('give End clues to the session owner only, and others a waiting message', () => {
    const { send } = show(roundFor('insider'))
    fireEvent.click(screen.getByRole('button', { name: 'End clues' }))
    expect(send).toHaveBeenCalledWith({ type: 'endClues', round: 4 })
    expect(screen.getByRole('button', { name: 'End clues' })).toHaveProperty('disabled', true)
    cleanup()
    show(roundFor('guesser'), { you: 'p2' })
    expect(screen.queryByRole('button', { name: 'End clues' })).toBeNull()
    expect(screen.getByText('Waiting for clues to finish')).toBeTruthy()
  })

  // Scenario 26.
  it('keep the choice marked in voting, with Voting in the top bar', () => {
    show(roundFor('insider', { selectedPlayerId: 'p4' }), { phase: 'voting' })
    expect(screen.getByText('Round 4 / Voting')).toBeTruthy()
    expect(orderRows()[3]!.className).toContain('is-selected')
    expect(screen.queryByRole('button', { name: 'End clues' })).toBeNull()
  })

  // Feedback tickets 03 (Scenario 1), 04 (Scenarios 1 and 2) and 05 (Scenarios 1 and 2).
  it.each(['clues', 'voting'] as const)(
    'show only the role lines above the items, the Player order title and no join code, in %s',
    (phase) => {
      for (const role of ['insider', 'guesser'] as const) {
        show(roundFor(role), { phase })
        expect(screen.queryByRole('heading', { name: 'Items' })).toBeNull()
        expect(screen.queryByText(/Target marked|Tap to select target/)).toBeNull()
        expect(screen.getByRole('heading', { name: 'Player order' })).toBeTruthy()
        expect(screen.queryByText(/speaking order/i)).toBeNull()
        expect(screen.queryByText('0042')).toBeNull()
        cleanup()
      }
    },
  )

  // Scenario 28: the full label is in the page, free to wrap.
  it('show long item labels in full', () => {
    show(roundFor('insider'))
    expect(screen.getByText(ITEMS[4]!).className).toContain('choice-label')
  })

  // Scenario 30.
  it('play no sound and do not vibrate', () => {
    const vibrate = vi.fn()
    vi.stubGlobal('navigator', { ...navigator, vibrate })
    const { container } = show(roundFor('guesser'))
    expect(vibrate).not.toHaveBeenCalled()
    expect(container.querySelector('audio, video')).toBeNull()
    vi.unstubAllGlobals()
  })

  // Scenario 31.
  it('announce neither the role nor the target', () => {
    const { container } = show(roundFor('insider'))
    const live = container.querySelectorAll('[role="status"], [role="alert"], [aria-live]')
    for (const region of live) expect(region.textContent).not.toMatch(/insider|guesser|target/i)
  })
})

describe('voting (ticket 12)', () => {
  const VOTING = { phase: 'voting' as const }

  // Scenarios 14, 16 and 17.
  it('names the choice on the confirm button, and disables it with no choice', () => {
    show(roundFor('insider'), VOTING)
    expect(screen.getByRole('button', { name: 'Confirm vote' })).toHaveProperty('disabled', true)
    cleanup()
    show(roundFor('insider', { selectedPlayerId: 'p2' }), VOTING)
    expect(screen.getByRole('button', { name: 'Confirm vote: Puzzled Panda' })).toHaveProperty(
      'disabled',
      false,
    )
    cleanup()
    show(roundFor('guesser', { selectedItemIndex: 3 }), VOTING)
    expect(screen.getByRole('button', { name: 'Confirm guess: Fortress' })).toBeTruthy()
  })

  // Scenario 15: a new tap renames the button at once.
  it('follows a changed choice before confirming', () => {
    show(roundFor('guesser', { selectedItemIndex: 3 }), VOTING)
    fireEvent.click(screen.getByRole('radio', { name: /Palace/ }))
    expect(screen.getByRole('button', { name: 'Confirm guess: Palace' })).toBeTruthy()
  })

  // Scenarios 18 and 19.
  it('sends the choice it names once, and locks it only when the server says so', () => {
    const { request, rerender } = show(roundFor('insider', { selectedPlayerId: 'p2' }), VOTING)
    const button = screen.getByRole('button', { name: 'Confirm vote: Puzzled Panda' })
    fireEvent.click(button)
    fireEvent.click(button)
    expect(request).toHaveBeenCalledTimes(1)
    expect(request).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'confirmChoice', round: 4, playerId: 'p2' }),
    )
    expect(button).toHaveProperty('disabled', true)
    // Still pending: not shown as confirmed.
    expect(screen.queryByText('Confirmed')).toBeNull()

    rerender(roundFor('insider', { selectedPlayerId: 'p2', confirmed: true, confirmedCount: 1 }), {
      revision: 11,
    })
    expect(orderRows()[2]!.className).toContain('is-confirmed')
    expect(within(orderRows()[2]!).getByText('Confirmed')).toBeTruthy()
    for (const radio of screen.getAllByRole('radio')) expect(radio).toHaveProperty('disabled', true)
    expect(orderRows()[0]!.className).toContain('is-locked')
  })

  // Scenarios 20 and 26.
  it('shows an announced error and allows a retry when the confirmation fails', async () => {
    const { request } = show(roundFor('guesser', { selectedItemIndex: 1 }), VOTING, async () => ({
      ok: false,
      reason: 'timeout',
    }))
    fireEvent.click(screen.getByRole('button', { name: 'Confirm guess: Prison' }))
    expect((await screen.findByRole('alert')).textContent).toBe(CONFIRM_FAILED)
    expect(screen.queryByText('Confirmed')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Confirm guess: Prison' }))
    expect(request).toHaveBeenCalledTimes(2)
  })

  // Scenarios 21–23.
  it('shows the waiting state with a count and no names once confirmed', () => {
    show(roundFor('guesser', { selectedItemIndex: 1, confirmed: true, confirmedCount: 2 }), VOTING)
    const footer = document.querySelector('footer')!
    expect(footer.textContent).toBe('Confirmed / waiting...2 of 4 confirmed')
    expect(within(footer).queryByRole('button')).toBeNull()
  })

  // Scenario 24.
  it('gives the session owner the same button and nothing to close voting early', () => {
    show(roundFor('insider', { selectedPlayerId: 'p2' }), VOTING)
    const buttons = within(document.querySelector('footer')!).getAllByRole('button')
    expect(buttons.map((b) => b.textContent)).toEqual(['Confirm vote: Puzzled Panda'])
  })

  // Scenario 16 again: confirming keeps both roles' screens the same shape.
  it('keeps the structure when a choice is confirmed', () => {
    const shape = (container: HTMLElement) =>
      [...container.querySelectorAll('*')]
        .map((el) => [...el.classList].filter((c) => !c.startsWith('is-')).join('.'))
        .join(' ')
    const before = shape(show(roundFor('guesser', { selectedItemIndex: 1 }), VOTING).container)
    cleanup()
    const insider = shape(show(roundFor('insider', { selectedPlayerId: 'p2' }), VOTING).container)
    expect(insider).toBe(before)
  })
})

// Ticket 19: a participant who left keeps their row in the speaking order.
it('labels a participant who left', () => {
  render(
    <RoundScreen
      view={viewFor(
        roundFor('insider', {
          left: [{ id: 'p5', handle: 'Gone Goat', icon: '🐐' }],
          speakingOrder: ['p3', 'p1', 'p2', 'p5'],
        }),
      )}
      round={roundFor('insider', {
        left: [{ id: 'p5', handle: 'Gone Goat', icon: '🐐' }],
        speakingOrder: ['p3', 'p1', 'p2', 'p5'],
      })}
      send={vi.fn(() => true)}
      request={vi.fn()}
    />,
  )
  expect(screen.getByText(/Gone Goat \(left\)/)).toBeTruthy()
})
