import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { SessionView } from '../shared/protocol.ts'
import { LiveAnnouncer } from './LiveAnnouncer.tsx'
import { nextReconnectDelay } from './reconnect.ts'
import { applySnapshot, phaseLabel } from './snapshot.ts'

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

const view = (revision: number, sessionId = 's1'): SessionView => ({
  sessionId,
  phase: 'lobby',
  revision,
  connections: [],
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
