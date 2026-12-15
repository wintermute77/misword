import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { PlayerView, SessionView } from '../shared/protocol.ts'
import { LobbyScreen } from './Lobby.tsx'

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
  countdownEndsAt: null,
  players,
  ...extra,
})

function show(view: SessionView, send = vi.fn(() => true)) {
  const ui = (v: SessionView) => (
    <LobbyScreen view={v} url={URL_} statusText={null} clockOffset={0} send={send} />
  )
  const result = render(ui(view))
  return { send, rerender: (v: SessionView) => result.rerender(ui(v)) }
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
