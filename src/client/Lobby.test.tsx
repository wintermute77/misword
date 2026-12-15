import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { PlayerView, SessionView } from '../shared/protocol.ts'
import type { SaveIdentity } from './IdentitySheet.tsx'
import { LobbyScreen } from './Lobby.tsx'
import { RoundHoldingScreen } from './RoundScreen.tsx'

// Ticket 05: the session lobby (WF-03A, WF-03B) and the minimal countdown.

const URL_ = 'https://misword.example/s/abc123'

const player = (n: number, extra: Partial<PlayerView> = {}): PlayerView => ({
  id: `p${n}`,
  membership: 'active',
  handle: ['Grumpy Tiger', 'Puzzled Panda', 'Jaunty Fox', 'Noble Owl'][n - 1]!,
  icon: ['🐯', '🐼', '🦊', '🦉'][n - 1]!,
  score: n === 2 ? 4 : 0,
  isOwner: n === 1,
  connected: true,
  ...extra,
})

const lobby = (players: PlayerView[], extra: Partial<SessionView> = {}): SessionView => ({
  sessionId: 'abc123',
  code: '0042',
  phase: 'lobby',
  revision: 7,
  you: 'p1',
  roundNumber: 0,
  inRound: false,
  round: null,
  countdownEndsAt: null,
  players,
  ...extra,
})

function show(
  view: SessionView,
  send = vi.fn(() => true),
  saveIdentity: SaveIdentity = vi.fn(() => Promise.resolve({ ok: true as const })),
) {
  const ui = (v: SessionView) => (
    <LobbyScreen
      view={v}
      url={URL_}
      statusText={null}
      clockOffset={0}
      send={send}
      saveIdentity={saveIdentity}
    />
  )
  const result = render(ui(view))
  return { send, saveIdentity, rerender: (v: SessionView) => result.rerender(ui(v)) }
}

const rows = () => screen.getAllByRole('listitem')
const startButton = () => screen.queryByRole('button', { name: 'Start game' })

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('Lobby contents', () => {
  // Scenario 6.
  it('shows the session code, Copy link and Share link', () => {
    show(lobby([player(1)]))
    expect(screen.getByText('0042')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Copy link' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Share link' })).toBeTruthy()
    // The link itself appears only when copying fails.
    expect(screen.queryByRole('textbox')).toBeNull()
  })

  // Scenarios 7, 8, 9 and 22.
  it('lists each player with a named icon, handle and score, marking you and the owner', () => {
    show(lobby([player(1), player(2)]))
    const [first, second] = rows()
    expect(within(first!).getByRole('img', { name: 'Tiger' }).textContent).toBe('🐯')
    expect(within(first!).getByText('Grumpy Tiger (you)')).toBeTruthy()
    expect(within(first!).getByText('Owner')).toBeTruthy()
    expect(within(second!).getByRole('img', { name: 'Panda' })).toBeTruthy()
    expect(within(second!).getByText('Puzzled Panda')).toBeTruthy()
    expect(within(second!).getByLabelText('Score 4')).toBeTruthy()
    expect(within(second!).queryByText('Owner')).toBeNull()
    expect(screen.getByText('Grumpy Tiger is owner')).toBeTruthy()
  })

  // Scenario 11.
  it('marks a disconnected player', () => {
    show(lobby([player(1), player(2, { connected: false })]))
    expect(within(rows()[1]!).getByText('Disconnected')).toBeTruthy()
    expect(within(rows()[0]!).queryByText('Disconnected')).toBeNull()
  })

  // Scenario 12.
  it("gives no controls on other players' rows", () => {
    show(lobby([player(1), player(2)]))
    expect(within(rows()[1]!).queryAllByRole('button')).toHaveLength(0)
    expect(within(rows()[1]!).queryAllByRole('textbox')).toHaveLength(0)
  })

  // Scenario 10: new players arrive in snapshots, with no refresh.
  it('shows a new player when a snapshot adds one', () => {
    const { rerender } = show(lobby([player(1)]))
    rerender(lobby([player(1), player(2)], { revision: 8 }))
    expect(screen.getByText('Puzzled Panda')).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Players (2)' })).toBeTruthy()
  })
})

describe('Start game', () => {
  // Scenario 13.
  it('shows other players a waiting message and no Start game', () => {
    show(lobby([player(1), player(2), player(3)], { you: 'p2' }))
    expect(screen.getByText('Waiting for Grumpy Tiger to start the game…')).toBeTruthy()
    expect(startButton()).toBeNull()
  })

  // Scenarios 14 and 15.
  it('is disabled with an explanation below three connected players, and enabled at three', () => {
    const { rerender } = show(lobby([player(1), player(2), player(3, { connected: false })]))
    expect(startButton()).toHaveProperty('disabled', true)
    const hint = screen.getByText('At least three players are needed to start.')
    expect(startButton()?.getAttribute('aria-describedby')).toBe(hint.id)

    rerender(lobby([player(1), player(2), player(3)], { revision: 8 }))
    expect(startButton()).toHaveProperty('disabled', false)
    expect(screen.queryByText('At least three players are needed to start.')).toBeNull()
  })

  it('counts a connected waiting player, but not a departed one', () => {
    show(lobby([player(1), player(2), player(3, { membership: 'waiting' })]))
    expect(startButton()).toHaveProperty('disabled', false)
    cleanup()
    show(lobby([player(1), player(2), player(3, { membership: 'departed' })]))
    expect(startButton()).toHaveProperty('disabled', true)
  })

  // Scenario 16, client side.
  it('sends startRound with the revision the owner saw', () => {
    const { send } = show(lobby([player(1), player(2), player(3)]))
    fireEvent.click(startButton()!)
    expect(send).toHaveBeenCalledWith({ type: 'startRound', expectedRevision: 7 })
  })

  it('shows the countdown from the server deadline: 3, 2, 1, then Get ready! alone', () => {
    vi.useFakeTimers({ now: 100_000 })
    show(
      lobby([player(1), player(2), player(3)], {
        phase: 'countdown',
        roundNumber: 1,
        inRound: true,
        countdownEndsAt: 103_000,
      }),
    )
    const digit = () => document.querySelector('.type-countdown')?.textContent
    expect(screen.getByText('Round 1')).toBeTruthy()
    expect(screen.getByText('Get ready!')).toBeTruthy()
    expect(digit()).toBe('3')
    act(() => vi.advanceTimersByTime(1000))
    expect(digit()).toBe('2')
    act(() => vi.advanceTimersByTime(1000))
    expect(digit()).toBe('1')
    act(() => vi.advanceTimersByTime(1000))
    expect(digit()).toBe('')
    // Scenario 16.
    const announced = screen.getAllByRole('status').map((el) => el.textContent)
    expect(announced).toContain('Round 1 is starting. Get ready!')
  })

  // Ticket 10, Scenario 15.
  it('ignores repeated taps while the start is pending, until a newer snapshot', () => {
    vi.useFakeTimers()
    const view = lobby([player(1), player(2), player(3)])
    const { send, rerender } = show(view)
    fireEvent.click(startButton()!)
    fireEvent.click(startButton()!)
    expect(send).toHaveBeenCalledTimes(1)
    expect(startButton()).toHaveProperty('disabled', true)

    // A refused start: the button comes back after five seconds.
    act(() => vi.advanceTimersByTime(5000))
    expect(startButton()).toHaveProperty('disabled', false)

    // A newer snapshot also ends the wait.
    fireEvent.click(startButton()!)
    rerender({ ...view, revision: 8 })
    expect(startButton()).toHaveProperty('disabled', false)
  })
})

describe('Copy link and Share link', () => {
  const click = (name: string) =>
    act(async () => fireEvent.click(screen.getByRole('button', { name })))
  const stubClipboard = (writeText: (text: string) => Promise<void>) => {
    const spy = vi.fn(writeText)
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText: spy } })
    return spy
  }

  // Scenario 17.
  it('confirms only after the copy succeeds, and copies the session URL alone', async () => {
    let finish!: () => void
    const writeText = stubClipboard(() => new Promise<void>((resolve) => (finish = resolve)))
    show(lobby([player(1)]))
    await click('Copy link')
    expect(screen.queryByText('Link copied')).toBeNull()
    await act(async () => finish())
    expect(screen.getByText('Link copied')).toBeTruthy()
    expect(writeText).toHaveBeenCalledWith(URL_)
  })

  // Scenario 18.
  it('shows the link as selectable text when copying fails', async () => {
    stubClipboard(() => Promise.reject(new DOMException('Denied', 'NotAllowedError')))
    show(lobby([player(1)]))
    await click('Copy link')
    expect(screen.queryByText('Link copied')).toBeNull()
    expect(
      screen.getByText("Couldn't copy the link. Select it below to copy it yourself."),
    ).toBeTruthy()
    expect(screen.getByRole('textbox', { name: 'Session link' })).toHaveProperty('value', URL_)
  })

  // Scenario 19.
  it("opens the device's share options with the session URL", async () => {
    const share = vi.fn(() => Promise.resolve())
    vi.stubGlobal('navigator', { ...navigator, share })
    show(lobby([player(1)]))
    await click('Share link')
    expect(share).toHaveBeenCalledWith(expect.objectContaining({ url: URL_ }))
  })

  // Scenario 20.
  it('copies the link when the device has no share options', async () => {
    const writeText = stubClipboard(() => Promise.resolve())
    show(lobby([player(1)]))
    await click('Share link')
    expect(writeText).toHaveBeenCalledWith(URL_)
    expect(screen.getByText('Link copied')).toBeTruthy()
  })

  // Scenario 21.
  it('treats cancelling the share sheet as no error', async () => {
    const share = vi.fn(() => Promise.reject(new DOMException('Cancelled', 'AbortError')))
    const writeText = vi.fn(() => Promise.resolve())
    vi.stubGlobal('navigator', { ...navigator, share, clipboard: { writeText } })
    show(lobby([player(1)]))
    await click('Share link')
    expect(writeText).not.toHaveBeenCalled()
    expect(screen.queryByText(/copy/i, { selector: '[role="status"]' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Share link' })).toBeTruthy()
  })
})

describe('Identity sheet (ticket 06)', () => {
  const ownRow = () => screen.getByRole('button', { name: /^Edit your identity/ })
  const handleField = () => screen.getByLabelText('Handle') as HTMLInputElement
  const save = () => act(async () => fireEvent.click(screen.getByRole('button', { name: 'Save' })))
  const sheet = () => screen.queryByRole('dialog', { name: 'Your identity' })

  // Scenarios 10, 21 and 22.
  it('opens from your own row with your handle and icon, and moves focus in', () => {
    show(lobby([player(1), player(2)]))
    fireEvent.click(ownRow())
    expect(sheet()).toBeTruthy()
    expect(handleField().value).toBe('Grumpy Tiger')
    expect(document.activeElement).toBe(handleField())
    expect(screen.getByRole('radio', { name: 'Tiger' })).toHaveProperty('checked', true)
    expect(screen.getAllByRole('radio')).toHaveLength(42)
    // Only your own row opens it.
    expect(within(rows()[1]!).queryByRole('button')).toBeNull()
  })

  // Scenarios 13 and 21.
  it.each([
    ['the close button', () => fireEvent.click(screen.getByRole('button', { name: 'Close' }))],
    ['Escape', () => fireEvent.keyDown(document, { key: 'Escape' })],
  ])('discards changes when closed with %s, and returns focus to your row', (_, close) => {
    const { saveIdentity } = show(lobby([player(1)]))
    fireEvent.click(ownRow())
    fireEvent.change(handleField(), { target: { value: 'Night Owl' } })
    close()
    expect(sheet()).toBeNull()
    expect(saveIdentity).not.toHaveBeenCalled()
    expect(document.activeElement).toBe(ownRow())
    fireEvent.click(ownRow())
    expect(handleField().value).toBe('Grumpy Tiger')
  })

  // Scenario 12, client side.
  it('saves the trimmed handle and chosen icon, then closes', async () => {
    const { saveIdentity } = show(lobby([player(1)]))
    fireEvent.click(ownRow())
    fireEvent.change(handleField(), { target: { value: ' Night Owl ' } })
    fireEvent.click(screen.getByRole('radio', { name: 'Owl' }))
    await save()
    expect(saveIdentity).toHaveBeenCalledWith({ handle: 'Night Owl', icon: '🦉' })
    expect(sheet()).toBeNull()
  })

  // Scenarios 14, 16, 17 and 23.
  it.each([
    ['', 'Enter a handle.'],
    ['   ', 'Enter a handle.'],
    ['puzzled panda', 'Another player is already using that handle.'],
  ])(
    'refuses %j before sending, with an announced error and the input kept',
    async (value, text) => {
      const { saveIdentity } = show(lobby([player(1), player(2)]))
      fireEvent.click(ownRow())
      fireEvent.change(handleField(), { target: { value } })
      await save()
      expect(screen.getByRole('alert').textContent).toBe(text)
      expect(handleField().getAttribute('aria-describedby')).toBe('identity-error')
      expect(handleField().value).toBe(value)
      expect(saveIdentity).not.toHaveBeenCalled()
    },
  )

  // Scenarios 14 and 15: refusals from the server, and no reply.
  it.each([
    ['taken', 'Another player is already using that handle.'],
    ['network', "Couldn't save. Check your connection and try again."],
  ])('keeps the input and shows an error when the server answers %s', async (reason, text) => {
    const saveIdentity = vi.fn(() => Promise.resolve({ ok: false as const, reason }))
    show(lobby([player(1)]), undefined, saveIdentity)
    fireEvent.click(ownRow())
    fireEvent.change(handleField(), { target: { value: 'Night Owl' } })
    fireEvent.click(screen.getByRole('radio', { name: 'Owl' }))
    await save()
    expect(screen.getByRole('alert').textContent).toBe(text)
    expect(handleField().value).toBe('Night Owl')
    expect(screen.getByRole('radio', { name: 'Owl' })).toHaveProperty('checked', true)
    expect(sheet()).toBeTruthy()
  })

  // Scenario 18.
  it('stops the handle at 20 characters and says so', () => {
    show(lobby([player(1)]))
    fireEvent.click(ownRow())
    expect(handleField().maxLength).toBe(20)
    fireEvent.change(handleField(), { target: { value: 'x'.repeat(20) } })
    expect(screen.getByRole('alert').textContent).toBe('Handles can be up to 20 characters.')
  })

  // Scenario 19.
  it('offers no edit control while you are playing in a round', () => {
    show(
      lobby([player(1), player(2), player(3)], {
        phase: 'countdown',
        roundNumber: 1,
        inRound: true,
        countdownEndsAt: Date.now() + 3000,
      }),
    )
    expect(screen.queryByRole('button', { name: /Edit your identity/ })).toBeNull()
  })

  // Scenario 20.
  it('shows a long handle in full, allowed to wrap', () => {
    const long = 'Supercalifragilistic'
    show(lobby([player(1), player(2, { handle: long })]))
    expect(within(rows()[1]!).getByText(long).className).toContain('player-handle')
  })
})

describe('Round holding screen (ticket 10)', () => {
  // Scenario 13, and role parity: the insider's and the guesser's screens are identical.
  it('shows the round number and speaking order, the same for every role', () => {
    const players = [player(1), player(2), player(3)]
    const base = { number: 1, items: ['A', 'B', 'C', 'D', 'E'], speakingOrder: ['p3', 'p1', 'p2'] }
    const render_ = (round: SessionView['round']) => {
      const { container } = render(
        <RoundHoldingScreen
          view={lobby(players, { phase: 'clues', inRound: true, round })}
          round={round!}
        />,
      )
      const html = container.innerHTML
      cleanup()
      return html
    }
    const insider = render_({ ...base, role: 'insider', targetIndex: 2 })
    const guesser = render_({ ...base, role: 'guesser', targetIndex: null })
    expect(insider).toBe(guesser)
    expect(insider).toContain('Round 1')
    expect(insider.indexOf('Jaunty Fox')).toBeLessThan(insider.indexOf('Grumpy Tiger'))
    expect(insider).not.toMatch(/insider|guesser|target/i)
  })
})
