import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { PlayerView, ResultView, SessionView } from '../shared/protocol.ts'
import { RevealScreen } from './RevealScreen.tsx'
import { VOIDED_TEXT } from './reveal-text.ts'

// Ticket 13: the round results (WF-08A).

const HANDLES = ['Grumpy Tiger', 'Puzzled Panda', 'Jaunty Fox', 'Noble Owl']
const player = (n: number): PlayerView => ({
  id: `p${n}`,
  membership: 'active',
  handle: HANDLES[n - 1]!,
  icon: '🐯',
  score: 0,
  isOwner: n === 1,
  connected: true,
})
const ITEMS = ['Castle', 'Prison', 'Palace', 'Fortress', 'Monastery']
// p4 is the guesser and guessed Fortress (wrong). p1 and p2 voted for p4; p3 didn't vote.
const SCORED: ResultView = {
  number: 4,
  voided: false,
  items: ITEMS,
  targetIndex: 0,
  guesserId: 'p4',
  guess: 3,
  correctVotes: 2,
  incorrectVotes: 0,
  rows: [
    { playerId: 'p1', votedFor: 'p4', points: 2 },
    { playerId: 'p2', votedFor: 'p4', points: 2 },
    { playerId: 'p3', votedFor: null, points: 0 },
    { playerId: 'p4', votedFor: null, points: -2 },
  ],
}
const VOIDED: ResultView = {
  number: 4,
  voided: true,
  items: null,
  targetIndex: null,
  guesserId: null,
  guess: null,
  correctVotes: null,
  incorrectVotes: null,
  rows: [1, 2, 3, 4].map((n) => ({ playerId: `p${n}`, votedFor: null, points: 0 })),
}

function show(result: ResultView, you = 'p1') {
  const view: SessionView = {
    sessionId: 's1',
    code: '0042',
    phase: 'interRound',
    revision: 20,
    you,
    roundNumber: 4,
    inRound: true,
    round: null,
    result,
    countdownEndsAt: null,
    players: [1, 2, 3, 4].map(player),
  }
  const send = vi.fn(() => true)
  render(<RevealScreen view={view} result={result} send={send} />)
  return { send }
}
const rowOf = (handle: string) =>
  screen.getByRole('rowheader', { name: new RegExp(handle) }).closest('tr')!
const cells = (handle: string) =>
  [...rowOf(handle).querySelectorAll('th, td')].map((c) => c.textContent)

afterEach(cleanup)

describe('scored round', () => {
  // Scenarios 17, 18 and 23.
  it('shows the target among the five items, the guesser and their guess', () => {
    show(SCORED)
    expect(screen.getByText('Round 4 / Results')).toBeTruthy()
    const list = screen.getByRole('heading', { name: 'The target was' }).parentElement!
    const items = within(list).getAllByRole('listitem')
    expect(items.map((i) => i.querySelector('.choice-label')!.textContent)).toEqual(ITEMS)
    expect(within(items[0]!).getByText('Target')).toBeTruthy()
    expect(screen.getByText('Noble Owl was the guesser')).toBeTruthy()
    expect(screen.getByText('Guessed Fortress / incorrect')).toBeTruthy()
  })

  it('says when the guess was correct', () => {
    show({ ...SCORED, guess: 0 })
    expect(screen.getByText('Guessed Castle / correct')).toBeTruthy()
  })

  // Scenario 19.
  it('says when the guesser made no guess', () => {
    show({ ...SCORED, guess: null })
    expect(screen.getByText('No guess made')).toBeTruthy()
  })

  // Scenarios 20–23.
  it('shows every vote, the vote counts and signed points', () => {
    show({ ...SCORED, correctVotes: 2, incorrectVotes: 1 })
    expect(screen.getByText('1 of 3 votes were incorrect')).toBeTruthy()
    expect(cells('Grumpy Tiger')).toEqual(['Grumpy Tiger (you)', 'Noble Owl', '+2'])
    expect(cells('Jaunty Fox')).toEqual(['Jaunty Fox', 'No vote', '0'])
    expect(cells('Noble Owl')).toEqual(['Noble Owl', '–', '−2'])
  })
})

describe('voided round', () => {
  // Scenarios 24 and 25.
  it('shows the reason and zero points, and no secrets', () => {
    show(VOIDED)
    expect(screen.getByText(VOIDED_TEXT)).toBeTruthy()
    expect(screen.queryByText('The target was')).toBeNull()
    expect(screen.queryByText(/was the guesser/)).toBeNull()
    expect(screen.queryByRole('columnheader', { name: 'Voted for' })).toBeNull()
    for (const handle of HANDLES) expect(cells(handle).at(-1)).toBe('0')
  })
})

describe('footer', () => {
  // Scenario 27, and decision 7: the session owner starts the next round.
  it('gives the session owner Next round, and everyone else a waiting message', () => {
    const { send } = show(SCORED)
    fireEvent.click(screen.getByRole('button', { name: 'Next round' }))
    expect(send).toHaveBeenCalledWith({ type: 'startRound', expectedRevision: 20 })
    cleanup()
    show(SCORED, 'p2')
    expect(screen.queryByRole('button', { name: 'Next round' })).toBeNull()
    expect(screen.getByText('Waiting for the next round')).toBeTruthy()
  })
})
