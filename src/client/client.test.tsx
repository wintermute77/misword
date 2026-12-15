import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { SessionView } from '../shared/protocol.ts'
import { App } from './App.tsx'
import { loadCredential, saveCredential } from './credentials.ts'
import { LiveAnnouncer } from './LiveAnnouncer.tsx'
import { nextReconnectDelay } from './reconnect.ts'
import { applySnapshot, phaseLabel } from './snapshot.ts'

const view = (revision: number, sessionId = 's1'): SessionView => ({
  sessionId,
  code: '0042',
  phase: 'lobby',
  revision,
  you: 'p1',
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
  it('shows Start a session, Join a session and How to play', () => {
    render(<App />)
    expect(screen.getByRole('heading', { name: 'Misword' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Start a session' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Join a session' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'How to play' })).toBeTruthy()
  })

  // Scenario 8.
  it('opens the code entry screen from Join a session', () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Join a session' }))
    expect(screen.getByRole('heading', { name: 'Join a session' })).toBeTruthy()
    expect(screen.getByLabelText('Enter your four-digit code')).toBeTruthy()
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
    const start = screen.getByRole('button', { name: 'Start a session' })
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
    fireEvent.click(screen.getByRole('button', { name: 'Start a session' }))

    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toContain('The session could not be started')
    const retry = screen.getByRole('button', { name: 'Start a session' })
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
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Start a session' })))

    expect(location.pathname).toBe('/s/abc123')
    expect(loadCredential('abc123')).toEqual({ playerId: 'p1', credential: 'secret-credential' })
    expect(screen.queryByRole('heading', { name: "You're not in this session" })).toBeNull()
  })
})

describe('Session page without a credential', () => {
  it("tells the visitor they're not in the session", () => {
    history.replaceState(null, '', '/s/unknown')
    render(<App />)
    expect(screen.getByRole('heading', { name: "You're not in this session" })).toBeTruthy()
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
