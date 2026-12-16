import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import type { FinalView, LeaderboardEntry, SessionView } from '../shared/protocol.ts'
import { scoreLine, winnersLine } from './final-text.ts'
import { SessionCompleteScreen } from './SessionCompleteScreen.tsx'

// Ticket 20: the session complete screen (WF-10).

afterEach(cleanup)

const entry = (
  playerId: string,
  handle: string,
  rank: number,
  total: number,
  departed = false,
): LeaderboardEntry => ({ playerId, handle, rank, roundChange: 0, total, departed })

// Ana and Bea tie on 7; Bea has left. Cal is third.
const BOARD = [entry('p4', 'Ana', 1, 7), entry('p2', 'Bea', 1, 7, true), entry('p3', 'Cal', 3, 2)]

function show(final: FinalView, leaderboard = BOARD) {
  const view: SessionView = {
    sessionId: 's1',
    code: '0042',
    phase: 'ended',
    revision: 30,
    you: 'p3',
    roundNumber: 5,
    inRound: false,
    round: null,
    result: null,
    leaderboard,
    final,
    countdownEndsAt: null,
    actions: [],
    players: [],
  }
  render(<SessionCompleteScreen view={view} final={final} leaderboard={leaderboard} />)
}

describe('session complete screen', () => {
  // Scenarios 12 and 13.
  it('names a single winner with their points and the scored rounds', () => {
    show({ winnerIds: ['p4'], roundsScored: 4 }, [
      entry('p4', 'Ana', 1, 7),
      entry('p3', 'Cal', 2, 2),
    ])
    expect(screen.getByRole('heading', { level: 1, name: 'Session complete' })).toBeTruthy()
    expect(screen.getByText('Ana wins!')).toBeTruthy()
    expect(screen.getByText('7 points / 4 rounds')).toBeTruthy()
  })

  // Scenario 14.
  it('names tied winners together', () => {
    show({ winnerIds: ['p4', 'p2'], roundsScored: 3 })
    expect(screen.getByText('Ana and Bea win!')).toBeTruthy()
  })

  // Scenario 15.
  it('names no winner when no round was scored', () => {
    show({ winnerIds: [], roundsScored: 0 })
    expect(screen.getByText('No rounds were played.')).toBeTruthy()
    expect(screen.queryByText(/wins?!/)).toBeNull()
  })

  // Scenarios 16 and 17.
  it('lists rank, handle and total, with shared ranks and departed players labelled', () => {
    show({ winnerIds: ['p4', 'p2'], roundsScored: 3 })
    const rows = screen.getAllByRole('listitem').map((li) => li.textContent)
    expect(rows).toEqual(['1.Ana7', '1.Bea (left)7', '3.Cal (you)2'])
    expect(screen.queryByLabelText(/^Round /)).toBeNull()
  })

  // Scenarios 18 and 19.
  it('offers only Return home, which goes to the landing screen', () => {
    show({ winnerIds: ['p4'], roundsScored: 1 })
    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual(['Return home'])
    history.replaceState(null, '', '/s/s1')
    fireEvent.click(screen.getByRole('button', { name: 'Return home' }))
    expect(location.pathname).toBe('/')
  })
})

describe('final wording', () => {
  it('lists three or more winners with commas and "and"', () => {
    expect(winnersLine(['Ana', 'Bea', 'Cal'])).toBe('Ana, Bea and Cal win!')
  })

  it('uses the singular for 1', () => {
    expect(scoreLine(1, 1)).toBe('1 point / 1 round')
    expect(scoreLine(-1, 2)).toBe('-1 point / 2 rounds')
  })
})
