import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CLOSE_INVALID_CREDENTIAL, CLOSE_LEFT, type SessionView } from '../shared/protocol.ts'
import { App } from './App.tsx'
import { loadCredential, saveCredential } from './credentials.ts'
import { JOIN_MESSAGES } from './join-messages.ts'
import { LiveAnnouncer } from './LiveAnnouncer.tsx'
import { nextReconnectDelay } from './reconnect.ts'
import { applySnapshot, phaseLabel } from './snapshot.ts'

const view = (revision: number, sessionId = 's1'): SessionView => ({
  sessionId,
  code: '0042',
  phase: 'lobby',
  revision,
  you: 'p1',
  roundNumber: 0,
  inRound: false,
  round: null,
  result: null,
  leaderboard: null,
  countdownEndsAt: null,
  final: null,
  actions: ['howToPlay'],
  players: [],
})

// A WebSocket that never connects, so pages that open one stay quiet in tests.
class SilentWebSocket extends EventTarget {
  send() {}
  close() {}
}

beforeEach(() => {
  history.replaceState(null, '', '/')
  localStorage.clear()
  vi.stubGlobal('WebSocket', SilentWebSocket)
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('Landing screen (ticket 03)', () => {
  // Scenario 7.
  // Feedback tickets 01 (Scenarios 1 and 2) and 02 (Scenarios 1–4): accessible names match the
  // visible labels.
  it('shows the logo, Start a game, Join a game and How to play', () => {
    render(<App />)
    const heading = screen.getByRole('heading', { level: 1, name: 'Misword' })
    expect(within(heading).getByRole('img', { name: 'Misword' })).toBeTruthy()
    expect(screen.queryByText('Think fast. Blend in.')).toBeNull()
    // The new strapline, below the logo. Capitals come from CSS, so screen readers read words.
    const strapline = screen.getByText('A game of word association and deduction')
    expect(
      heading.compareDocumentPosition(strapline) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Start a game' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Join a game' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'How to play' })).toBeTruthy()
  })

  // Scenario 8.
  it('opens the code entry screen, titled Join a game, from Join a game', () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Join a game' }))
    expect(screen.getByRole('heading', { name: 'Join a game' })).toBeTruthy()
    expect(screen.getByLabelText('Enter your four-digit code')).toBeTruthy()
  })

  // Feedback ticket 01, Scenario 3.
  it('shows the name as text when the logo cannot load', () => {
    render(<App />)
    fireEvent.error(screen.getByRole('img', { name: 'Misword' }))
    const heading = screen.getByRole('heading', { level: 1, name: 'Misword' })
    expect(heading.textContent).toBe('Misword')
    expect(screen.queryByRole('img', { name: 'Misword' })).toBeNull()
  })

  // Scenario 9, with focus moving into the dialog and back.
  it('opens How to play, and returns focus to the link when dismissed', () => {
    render(<App />)
    const link = screen.getByRole('button', { name: 'How to play' })
    fireEvent.click(link)
    const dialog = screen.getByRole('dialog', { name: 'How to play' })
    expect(dialog.contains(document.activeElement)).toBe(true)

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(link)
  })

  // Scenario 12.
  it('ignores repeated taps while the start request is pending', () => {
    const fetchMock = vi.fn(() => new Promise<Response>(() => {}))
    vi.stubGlobal('fetch', fetchMock)
    render(<App />)
    const start = screen.getByRole('button', { name: 'Start a game' })
    fireEvent.click(start)
    fireEvent.click(screen.getByRole('button', { name: 'Starting…' }))
    expect(screen.getByRole('button', { name: 'Starting…' })).toHaveProperty('disabled', true)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  // Scenarios 13, 14 and 15: an alert (announced by screen readers) and a working retry
  // that reuses the same requestId.
  it('shows an alert when the session cannot be started, and allows a retry', async () => {
    const fetchMock = vi.fn(async () => new Response('down', { status: 503 }))
    vi.stubGlobal('fetch', fetchMock)
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Start a game' }))

    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toContain('The session could not be started')
    const retry = screen.getByRole('button', { name: 'Start a game' })
    expect(retry).toHaveProperty('disabled', false)

    await act(async () => fireEvent.click(retry))
    const bodies = fetchMock.mock.calls.map((call) => (call as unknown[])[1] as RequestInit)
    expect(bodies[0]?.body).toBe(bodies[1]?.body)
  })

  // Scenarios 10 and 11.
  it('stores the credential and goes straight to the lobby when the session is created', async () => {
    const created = {
      sessionId: 'abc123',
      code: '0042',
      playerId: 'p1',
      credential: 'secret-credential',
      url: 'http://localhost/s/abc123',
    }
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Response.json(created, { status: 201 })),
    )
    render(<App />)
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Start a game' })))

    expect(location.pathname).toBe('/s/abc123')
    expect(loadCredential('abc123')).toEqual({ playerId: 'p1', credential: 'secret-credential' })
    expect(screen.queryByRole('heading', { name: "You're not in this session" })).toBeNull()
  })
})

// Routes fetch calls by path. Each handler returns [status, body], or throws for a network error.
function stubApi(handlers: Record<string, () => [number, unknown]>) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
    const path = String(input)
    const key = Object.keys(handlers).find((k) => path.endsWith(k))
    if (!key) throw new Error(`Unexpected fetch: ${path}`)
    const [status, body] = handlers[key]!()
    return Response.json(body, { status })
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

const joinedBody = {
  sessionId: 'abc123',
  code: '0042',
  playerId: 'p2',
  credential: 'joiner-credential',
  url: 'http://localhost/s/abc123',
}

describe('Join screen (ticket 04)', () => {
  const openJoin = () => {
    history.replaceState(null, '', '/join')
    render(<App />)
    return screen.getByLabelText('Enter your four-digit code') as HTMLInputElement
  }
  const submit = () =>
    act(async () => fireEvent.click(screen.getByRole('button', { name: 'Join' })))

  // Scenario 14.
  it('shows the code field, Join and Back', () => {
    const field = openJoin()
    expect(field.getAttribute('inputmode')).toBe('numeric')
    expect(screen.getByRole('button', { name: 'Join' })).toBeTruthy()
    expect(screen.getByRole('button', { name: '‹ Back' })).toBeTruthy()
  })

  // Scenario 25.
  it('returns to the landing screen from Back', () => {
    openJoin()
    fireEvent.click(screen.getByRole('button', { name: '‹ Back' }))
    expect(screen.getByRole('button', { name: 'Start a game' })).toBeTruthy()
  })

  // Scenarios 16 and 26: digits only, leading zeros kept.
  it('keeps only digits, including leading zeros', () => {
    const field = openJoin()
    fireEvent.change(field, { target: { value: '0a0-4 2' } })
    expect(field.value).toBe('0042')
  })

  it('shows each digit in its own fixed cell', () => {
    const field = openJoin()
    fireEvent.change(field, { target: { value: '042' } })
    const cells = [...document.querySelectorAll('.code-digit')].map((c) => c.textContent)
    expect(cells).toEqual(['0', '4', '2', ''])
  })

  // Scenario 29.
  it('keeps the first four digits of a longer value, and says so', () => {
    const field = openJoin()
    fireEvent.change(field, { target: { value: '123456' } })
    expect(field.value).toBe('1234')
    expect(screen.getByRole('alert').textContent).toBe(JOIN_MESSAGES['too-long'])
  })

  // Scenarios 27, 28 and 30.
  it('refuses to submit an empty or short code, with an announced, linked error', async () => {
    const fetchMock = stubApi({})
    const field = openJoin()
    await submit()
    expect(screen.getByRole('alert').textContent).toBe(JOIN_MESSAGES.required)
    expect(field.getAttribute('aria-invalid')).toBe('true')
    expect(field.getAttribute('aria-describedby')).toBe('join-error')

    fireEvent.change(field, { target: { value: '12' } })
    await submit()
    expect(screen.getByRole('alert').textContent).toBe(JOIN_MESSAGES['too-short'])
    expect(fetchMock).not.toHaveBeenCalled()
  })

  // Scenarios 17 and 20.
  it('joins with a valid code, stores the credential and opens the lobby', async () => {
    stubApi({
      '/api/sessions/resolve': () => [200, { sessionId: 'abc123' }],
      '/api/sessions/abc123/join': () => [201, joinedBody],
    })
    const field = openJoin()
    fireEvent.change(field, { target: { value: '0042' } })
    await submit()
    expect(location.pathname).toBe('/s/abc123')
    expect(loadCredential('abc123')).toEqual({ playerId: 'p2', credential: 'joiner-credential' })
  })

  // Scenario 7.
  it('restores a device that already belongs to the session, without joining again', async () => {
    saveCredential('abc123', { playerId: 'p1', credential: 'existing' })
    const fetchMock = stubApi({ '/api/sessions/resolve': () => [200, { sessionId: 'abc123' }] })
    const field = openJoin()
    fireEvent.change(field, { target: { value: '0042' } })
    await submit()
    expect(location.pathname).toBe('/s/abc123')
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(loadCredential('abc123')?.credential).toBe('existing')
  })

  // Scenarios 21 and 22.
  it.each([
    ['an unknown code', () => [404, { error: 'not-found' }] as [number, unknown], 'not-found'],
    [
      'a network failure',
      (): [number, unknown] => {
        throw new TypeError('Failed to fetch')
      },
      'network',
    ],
  ] as const)(
    'shows an inline error for %s, keeps the code and allows a retry',
    async (_, handler, key) => {
      const fetchMock = stubApi({ '/api/sessions/resolve': handler })
      const field = openJoin()
      fireEvent.change(field, { target: { value: '0042' } })
      await submit()
      expect(screen.getByRole('alert').textContent).toBe(JOIN_MESSAGES[key])
      expect(field.value).toBe('0042')
      expect(screen.getByRole('button', { name: 'Join' })).toHaveProperty('disabled', false)
      await submit()
      expect(fetchMock).toHaveBeenCalledTimes(2)
    },
  )

  it('shows an inline error when the session has ended', async () => {
    stubApi({
      '/api/sessions/resolve': () => [200, { sessionId: 'abc123' }],
      '/api/sessions/abc123/join': () => [410, { error: 'ended' }],
    })
    const field = openJoin()
    fireEvent.change(field, { target: { value: '0042' } })
    await submit()
    expect(screen.getByRole('alert').textContent).toBe(JOIN_MESSAGES.ended)
  })
})

describe('Session URL (ticket 04)', () => {
  // Scenarios 18 and 20.
  it('joins a visitor without a credential and stores it, without the join screen', async () => {
    const fetchMock = stubApi({ '/api/sessions/abc123/join': () => [201, joinedBody] })
    history.replaceState(null, '', '/s/abc123')
    await act(async () => render(<App />))
    expect(loadCredential('abc123')?.credential).toBe('joiner-credential')
    expect(screen.queryByLabelText('Enter your four-digit code')).toBeNull()
    // Every attempt reuses one requestId, so a double run can't create two players.
    const bodies = fetchMock.mock.calls.map((c) => ((c as unknown[])[1] as RequestInit).body)
    expect(new Set(bodies).size).toBe(1)
  })

  // Scenarios 23 and 24.
  it('shows that an unknown or ended session is not available, with a way back', async () => {
    stubApi({ '/api/sessions/gone/join': () => [404, { error: 'not-found' }] })
    history.replaceState(null, '', '/s/gone')
    await act(async () => render(<App />))
    expect(screen.getByRole('heading', { name: "This session isn't available" })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Back to start' }))
    expect(screen.getByRole('button', { name: 'Start a game' })).toBeTruthy()
  })
})

describe('Waiting player (ticket 04)', () => {
  // Scenario 19.
  it('shows the late-joiner screen with no round information', async () => {
    const snapshot: SessionView = {
      sessionId: 'abc123',
      code: '0042',
      phase: 'clues',
      revision: 3,
      you: 'p2',
      roundNumber: 1,
      inRound: false,
      round: null,
      result: null,
      leaderboard: null,
      countdownEndsAt: null,
      final: null,
      actions: ['howToPlay'],
      players: [
        {
          id: 'p1',
          membership: 'active',
          handle: 'Grumpy Tiger',
          icon: '🐯',
          score: 0,
          isOwner: true,
          connected: true,
        },
        {
          id: 'p2',
          membership: 'waiting',
          handle: 'Puzzled Panda',
          icon: '🐼',
          score: 0,
          isOwner: false,
          connected: true,
        },
      ],
    }
    // Opens, then delivers one snapshot, like the server after a valid hello.
    class SnapshotWebSocket extends EventTarget {
      constructor() {
        super()
        setTimeout(() => {
          this.dispatchEvent(new Event('open'))
          this.dispatchEvent(
            new MessageEvent('message', {
              data: JSON.stringify({ type: 'snapshot', view: snapshot, serverTime: Date.now() }),
            }),
          )
        })
      }
      send() {}
      close() {}
    }
    vi.stubGlobal('WebSocket', SnapshotWebSocket)
    saveCredential('abc123', { playerId: 'p2', credential: 'c2' })
    history.replaceState(null, '', '/s/abc123')
    render(<App />)

    expect(await screen.findByRole('heading', { name: "You're in!" })).toBeTruthy()
    expect(screen.getByText('Puzzled Panda')).toBeTruthy()
    expect(screen.getByText('You join when the next round begins.')).toBeTruthy()
    // No other player, role or phase information.
    expect(screen.queryByText('Grumpy Tiger')).toBeNull()
    expect(screen.queryByText(/clues/i)).toBeNull()

    // Ticket 06, Scenario 11.
    fireEvent.click(screen.getByRole('button', { name: 'Edit identity' }))
    expect(screen.getByRole('dialog', { name: 'Your identity' })).toBeTruthy()
  })
})

describe('Round routing (ticket 10)', () => {
  it('shows the late-joiner screen to an active player left out of the round', async () => {
    const snapshot: SessionView = {
      sessionId: 'abc123',
      code: '0042',
      phase: 'clues',
      revision: 9,
      you: 'p2',
      roundNumber: 1,
      inRound: false,
      round: null,
      result: null,
      leaderboard: null,
      countdownEndsAt: null,
      final: null,
      actions: ['howToPlay'],
      players: [
        {
          id: 'p1',
          membership: 'active',
          handle: 'Grumpy Tiger',
          icon: '🐯',
          score: 0,
          isOwner: true,
          connected: true,
        },
        {
          id: 'p2',
          membership: 'active',
          handle: 'Puzzled Panda',
          icon: '🐼',
          score: 0,
          isOwner: false,
          connected: true,
        },
      ],
    }
    class SnapshotWebSocket extends EventTarget {
      constructor() {
        super()
        setTimeout(() => {
          this.dispatchEvent(new Event('open'))
          this.dispatchEvent(
            new MessageEvent('message', {
              data: JSON.stringify({ type: 'snapshot', view: snapshot, serverTime: Date.now() }),
            }),
          )
        })
      }
      send() {}
      close() {}
    }
    vi.stubGlobal('WebSocket', SnapshotWebSocket)
    saveCredential('abc123', { playerId: 'p2', credential: 'c2' })
    history.replaceState(null, '', '/s/abc123')
    render(<App />)
    expect(await screen.findByRole('heading', { name: "You're in!" })).toBeTruthy()
    // Left out, not playing: they may edit their identity.
    expect(screen.getByRole('button', { name: 'Edit identity' })).toBeTruthy()
  })
})

describe('credentials', () => {
  it('round-trips through storage, and ignores malformed entries', () => {
    saveCredential('s1', { playerId: 'p1', credential: 'c1' })
    expect(loadCredential('s1')).toEqual({ playerId: 'p1', credential: 'c1' })
    localStorage.setItem('misword:session:s2', '{"playerId":1}')
    expect(loadCredential('s2')).toBeNull()
  })
})

describe('nextReconnectDelay', () => {
  it('backs off exponentially between half and all of a capped ceiling', () => {
    const low = () => 0
    const high = () => 1
    expect(nextReconnectDelay(1, low)).toBe(250)
    expect(nextReconnectDelay(1, high)).toBe(500)
    expect(nextReconnectDelay(3, high)).toBe(2000)
    expect(nextReconnectDelay(8, low)).toBe(5000)
    expect(nextReconnectDelay(8, high)).toBe(10_000)
  })

  it('gives up after eight attempts, well inside the 2-minute disconnect rule', () => {
    expect(nextReconnectDelay(9)).toBeNull()
    let worstCaseTotal = 0
    for (let attempt = 1; attempt <= 8; attempt++) {
      worstCaseTotal += nextReconnectDelay(attempt, () => 1) ?? 0
    }
    expect(worstCaseTotal).toBeLessThan(120_000)
  })
})

describe('applySnapshot', () => {
  it('keeps the current view when the incoming snapshot is older or the same revision', () => {
    const current = view(5)
    expect(applySnapshot(current, view(4))).toBe(current)
    expect(applySnapshot(current, view(5))).toBe(current)
  })

  it('takes a newer snapshot, or any snapshot for a different session', () => {
    expect(applySnapshot(view(5), view(6)).revision).toBe(6)
    expect(applySnapshot(view(5), view(1, 's2')).sessionId).toBe('s2')
    expect(applySnapshot(null, view(1)).revision).toBe(1)
  })
})

describe('LiveAnnouncer', () => {
  // Ticket 02, Scenario 7: the screen reader announces a new game phase.
  it('announces a phase change in a polite live region', () => {
    const { rerender } = render(<LiveAnnouncer message={`Phase: ${phaseLabel('lobby')}`} />)
    const region = screen.getByRole('status')
    expect(region.getAttribute('aria-live')).toBe('polite')
    expect(region.textContent).toBe('Phase: Lobby')

    rerender(<LiveAnnouncer message={`Phase: ${phaseLabel('clues')}`} />)
    expect(screen.getByRole('status').textContent).toBe('Phase: Clues')
  })
})

describe('Reveal routing (ticket 13)', () => {
  // Scenario 26.
  it('shows the results between rounds and announces them', async () => {
    const snapshot: SessionView = {
      sessionId: 'abc123',
      code: '0042',
      phase: 'interRound',
      revision: 9,
      you: 'p2',
      roundNumber: 2,
      inRound: true,
      round: null,
      result: {
        number: 2,
        voided: true,
        voidedBy: 'votes',
        items: null,
        targetIndex: null,
        guesserId: null,
        guess: null,
        correctVotes: null,
        incorrectVotes: null,
        rows: [{ playerId: 'p2', votedFor: null, points: 0 }],
      },
      leaderboard: [
        {
          playerId: 'p2',
          handle: 'Puzzled Panda',
          rank: 1,
          roundChange: 0,
          total: 0,
          departed: false,
        },
      ],
      countdownEndsAt: null,
      final: null,
      actions: ['howToPlay'],
      players: [
        {
          id: 'p2',
          membership: 'active',
          handle: 'Puzzled Panda',
          icon: '🐼',
          score: 0,
          isOwner: false,
          connected: true,
        },
      ],
    }
    class SnapshotWebSocket extends EventTarget {
      constructor() {
        super()
        setTimeout(() => {
          this.dispatchEvent(new Event('open'))
          this.dispatchEvent(
            new MessageEvent('message', {
              data: JSON.stringify({ type: 'snapshot', view: snapshot, serverTime: Date.now() }),
            }),
          )
        })
      }
      send() {}
      close() {}
    }
    vi.stubGlobal('WebSocket', SnapshotWebSocket)
    saveCredential('abc123', { playerId: 'p2', credential: 'c2' })
    history.replaceState(null, '', '/s/abc123')
    render(<App />)

    expect(await screen.findByText('Round 2 results')).toBeTruthy()
    const announced = screen.getAllByRole('status').map((s) => s.textContent)
    expect(announced).toContain('Round 2 results are available')
  })
})

describe('Late-joiner screen (ticket 15)', () => {
  const PLAYERS: SessionView['players'] = [
    {
      id: 'p1',
      membership: 'active',
      handle: 'Grumpy Tiger',
      icon: '🐯',
      score: 0,
      isOwner: true,
      connected: true,
    },
    {
      id: 'p2',
      membership: 'waiting',
      handle: 'Puzzled Panda',
      icon: '🐼',
      score: 0,
      isOwner: false,
      connected: true,
    },
  ]
  const snapshotFor = (you: string, extra: Partial<SessionView> = {}): SessionView => ({
    sessionId: 'abc123',
    code: '0042',
    phase: 'voting',
    revision: 7,
    you,
    roundNumber: 3,
    inRound: false,
    round: null,
    result: null,
    leaderboard: null,
    countdownEndsAt: null,
    final: null,
    actions: ['howToPlay'],
    players: PLAYERS,
    ...extra,
  })
  // Delivers one snapshot, records what the client sends, and lets the test close it.
  function fakeServer(snapshot: SessionView) {
    const sent: unknown[] = []
    const sockets: EventTarget[] = []
    class FakeWebSocket extends EventTarget {
      constructor() {
        super()
        sockets.push(this)
        setTimeout(() => {
          this.dispatchEvent(new Event('open'))
          this.dispatchEvent(
            new MessageEvent('message', {
              data: JSON.stringify({ type: 'snapshot', view: snapshot, serverTime: Date.now() }),
            }),
          )
        })
      }
      send(data: string) {
        sent.push(JSON.parse(data))
      }
      close() {}
    }
    vi.stubGlobal('WebSocket', FakeWebSocket)
    const close = (code: number) =>
      act(() => {
        sockets.at(-1)!.dispatchEvent(Object.assign(new Event('close'), { code }))
      })
    return { sent, close }
  }

  // Ticket 20, Scenarios 11 and 20: an ended session routes to the session complete screen and
  // announces it.
  it('shows the session complete screen and announces it', async () => {
    fakeServer(
      snapshotFor('p2', {
        phase: 'ended',
        actions: [],
        leaderboard: [
          {
            playerId: 'p1',
            handle: 'Grumpy Tiger',
            rank: 1,
            roundChange: 0,
            total: 4,
            departed: false,
          },
          {
            playerId: 'p2',
            handle: 'Puzzled Panda',
            rank: 2,
            roundChange: 0,
            total: 1,
            departed: false,
          },
        ],
        final: { winnerIds: ['p1'], roundsScored: 2 },
      }),
    )
    saveCredential('abc123', { playerId: 'p2', credential: 'c2' })
    history.replaceState(null, '', '/s/abc123')
    render(<App />)
    expect(await screen.findByRole('heading', { name: 'Session complete' })).toBeTruthy()
    expect(screen.getByText('Grumpy Tiger wins!')).toBeTruthy()
    expect(screen.getByRole('status').textContent).toBe('Session complete')
    expect(screen.queryByRole('button', { name: 'More' })).toBeNull()
  })

  // Ticket 21, Scenarios 17, 18 and 24: a lost connection covers the last screen with the banner,
  // and the next snapshot removes it.
  it('shows the reconnecting banner over the last screen until the connection is back', async () => {
    const server = fakeServer(snapshotFor('p2', { actions: ['howToPlay', 'leaveSession'] }))
    saveCredential('abc123', { playerId: 'p2', credential: 'c2' })
    history.replaceState(null, '', '/s/abc123')
    render(<App />)
    expect(await screen.findByRole('heading', { name: "You're in!" })).toBeTruthy()
    server.close(1006)
    const alert = screen.getByRole('alert')
    expect(alert.textContent).toBe('Connection lost. Reconnecting...')
    expect(screen.getByRole('dialog', { name: 'Connection' })).toBeTruthy()
    // The last screen stays visible behind it.
    expect(screen.getByText('Misword / 0042')).toBeTruthy()
    await vi.waitFor(() => expect(screen.queryByRole('dialog', { name: 'Connection' })).toBeNull())
    expect(screen.getByRole('heading', { name: "You're in!" })).toBeTruthy()
  })

  // Ticket 21, Scenarios 21 and 22.
  it('returns to the landing screen with a notice when the credential is refused', async () => {
    const server = fakeServer(snapshotFor('p2'))
    saveCredential('abc123', { playerId: 'p2', credential: 'c2' })
    history.replaceState(null, '', '/s/abc123')
    render(<App />)
    expect(await screen.findByRole('heading', { name: "You're in!" })).toBeTruthy()
    server.close(CLOSE_INVALID_CREDENTIAL)
    expect(await screen.findByRole('button', { name: 'Start a game' })).toBeTruthy()
    expect(location.pathname).toBe('/')
    expect(screen.getByRole('alert').textContent).toBe(
      'This session has ended or expired. Start or join a new session.',
    )
    expect(loadCredential('abc123')).toBeNull()
  })

  // Scenarios 8–13: the WF-09 wording, Edit identity and Leave session.
  it('shows the round number, the code and both buttons, and leaves the session', async () => {
    const server = fakeServer(snapshotFor('p2', { actions: ['howToPlay', 'leaveSession'] }))
    saveCredential('abc123', { playerId: 'p2', credential: 'c2' })
    history.replaceState(null, '', '/s/abc123')
    render(<App />)

    expect(await screen.findByRole('heading', { name: "You're in!" })).toBeTruthy()
    expect(screen.getByText('Misword / 0042')).toBeTruthy()
    expect(screen.getByText('Round 3 is in progress')).toBeTruthy()
    expect(screen.getByText('You join when the next round begins.')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Edit identity' })).toBeTruthy()

    // Ticket 17, Scenarios 13 and 17: Leave session asks first.
    fireEvent.click(screen.getByRole('button', { name: 'Leave session' }))
    const dialog = screen.getByRole('dialog', { name: 'Leave session' })
    expect(server.sent).not.toContainEqual(expect.objectContaining({ type: 'leaveSession' }))
    expect(
      within(dialog).getByText(
        'Leave this session? You will no longer take part. Your score stays on the leaderboard.',
      ),
    ).toBeTruthy()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Leave session' }))
    expect(server.sent.at(-1)).toEqual({ type: 'leaveSession' })
    // The server closes the socket: the credential is forgotten and the start page shows.
    server.close(CLOSE_LEFT)
    expect(await screen.findByRole('button', { name: 'Start a game' })).toBeTruthy()
    expect(loadCredential('abc123')).toBeNull()
  })

  // Scenario 14: a session owner left out of the round, with no Leave until ticket 19.
  it('shows the session owner the late-joiner screen with no round data and no Leave', async () => {
    fakeServer(snapshotFor('p1', { players: PLAYERS.map((p) => ({ ...p, membership: 'active' })) }))
    saveCredential('abc123', { playerId: 'p1', credential: 'c1' })
    history.replaceState(null, '', '/s/abc123')
    render(<App />)

    expect(await screen.findByRole('heading', { name: "You're in!" })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Leave session' })).toBeNull()
    expect(screen.queryByRole('radiogroup')).toBeNull()
    expect(screen.queryByText(/Confirm|guesser|insider/)).toBeNull()
  })

  // Scenarios 15 and 16: between rounds, a former waiting player sees the leaderboard only.
  it('moves a former waiting player to the leaderboard, without the round results', async () => {
    fakeServer(
      snapshotFor('p2', {
        phase: 'interRound',
        players: PLAYERS.map((p) => ({ ...p, membership: 'active' })),
        leaderboard: [
          {
            playerId: 'p1',
            handle: 'Grumpy Tiger',
            rank: 1,
            roundChange: 2,
            total: 2,
            departed: false,
          },
          {
            playerId: 'p2',
            handle: 'Puzzled Panda',
            rank: 2,
            roundChange: 0,
            total: 0,
            departed: false,
          },
        ],
      }),
    )
    saveCredential('abc123', { playerId: 'p2', credential: 'c2' })
    history.replaceState(null, '', '/s/abc123')
    render(<App />)

    expect(await screen.findByRole('heading', { level: 1, name: 'After round 3' })).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Leaderboard' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'View round results' })).toBeNull()
    expect(screen.queryByText('The target was')).toBeNull()
    expect(screen.getByText('Waiting for Grumpy Tiger...')).toBeTruthy()
  })
})
