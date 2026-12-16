import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { LeaderboardEntry, PlayerView, ResultView, SessionView } from '../shared/protocol.ts'
import { RevealScreen } from './RevealScreen.tsx'
import {
  DEPARTURE_VOIDED_TEXT,
  OWNER_VOIDED_AFTER_TEXT,
  OWNER_VOIDED_TEXT,
  VOIDED_TEXT,
} from './reveal-text.ts'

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
  voidedBy: null,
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
  voidedBy: 'votes',
  items: null,
  targetIndex: null,
  guesserId: null,
  guess: null,
  correctVotes: null,
  incorrectVotes: null,
  rows: [1, 2, 3, 4].map((n) => ({ playerId: `p${n}`, votedFor: null, points: 0 })),
}

// Totals 8, 8, 7 and a departed player on 3. p2 is "Puzzled Panda".
const BOARD: LeaderboardEntry[] = [
  { playerId: 'p2', handle: 'Puzzled Panda', rank: 1, roundChange: 2, total: 8, departed: false },
  { playerId: 'p1', handle: 'Grumpy Tiger', rank: 1, roundChange: 2, total: 8, departed: false },
  { playerId: 'p3', handle: 'Jaunty Fox', rank: 3, roundChange: 0, total: 7, departed: false },
  { playerId: 'p4', handle: 'Noble Owl', rank: 4, roundChange: -2, total: 3, departed: true },
]

function show(result: ResultView, you = 'p1', players = [1, 2, 3, 4].map(player)) {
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
    leaderboard: BOARD,
    countdownEndsAt: null,
    final: null,
    actions: ['howToPlay'],
    players,
  }
  const send = vi.fn(() => true)
  render(<RevealScreen view={view} result={result} leaderboard={BOARD} send={send} />)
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
    expect(screen.getByRole('heading', { level: 1, name: 'Round 4 results' })).toBeTruthy()
    const list = screen.getByRole('heading', { name: 'The target was' }).parentElement!
    const items = within(list).getAllByRole('listitem')
    expect(items.map((i) => i.querySelector('.choice-label')!.textContent)).toEqual(ITEMS)
    expect(within(items[0]!).getByText('Target')).toBeTruthy()
    expect(screen.getByText('Noble Owl was the guesser')).toBeTruthy()
    // Feedback ticket 09, Scenario 2.
    expect(screen.getByText('They incorrectly guessed Fortress')).toBeTruthy()
  })

  // Feedback ticket 05, Scenario 2: no join code on the results or the leaderboard.
  it('shows no join code on the results or the leaderboard', () => {
    show(SCORED)
    expect(screen.queryByText('0042')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'View leaderboard' }))
    expect(screen.queryByText('0042')).toBeNull()
  })

  // Feedback ticket 09, Scenario 1.
  it('says when the guess was correct', () => {
    show({ ...SCORED, guess: 0 })
    expect(screen.getByText('They correctly guessed Castle')).toBeTruthy()
  })

  // Scenario 19; feedback ticket 09, Scenario 3.
  it('says when the guesser made no guess', () => {
    show({ ...SCORED, guess: null })
    expect(screen.getByText('They did not make a guess')).toBeTruthy()
  })

  // Scenarios 20–23.
  it('shows every vote, the vote counts and signed points', () => {
    show({ ...SCORED, correctVotes: 2, incorrectVotes: 1 })
    // Feedback ticket 09, Scenario 4: the line counts correct votes.
    expect(screen.getByText('2 of 3 votes were correct')).toBeTruthy()
    expect(cells('Grumpy Tiger')).toEqual(['Grumpy Tiger (you)', 'Noble Owl', '+2'])
    expect(cells('Jaunty Fox')).toEqual(['Jaunty Fox', 'No vote', '0'])
    expect(cells('Noble Owl')).toEqual(['Noble Owl', '–', '−2'])
  })
})

describe('results highlighting and wording (feedback tickets 08 and 09)', () => {
  const rows = () =>
    within(screen.getByRole('heading', { name: 'The target was' }).parentElement!).getAllByRole(
      'listitem',
    )
  // Each item's state classes and badge, in order.
  const marks = () =>
    rows().map((row) => [
      row.className.replace('choice-row', '').trim(),
      row.querySelector('.choice-badge')!.textContent,
    ])

  // Scenarios 1, 2 and 3: the target in green, a wrong choice in red with a Guess badge.
  it('marks the target and the wrong choice', () => {
    show(SCORED)
    expect(marks()).toEqual([
      ['is-target', 'Target'],
      ['', ''],
      ['', ''],
      ['is-wrong-guess', 'Guess'],
      ['', ''],
    ])
    // The badge is inside the row, so a screen reader reads it with the word.
    expect(rows()[3]!.textContent).toBe('FortressGuess')
  })

  // Scenarios 4 and 5: only the target is marked.
  it.each([
    ['a correct guess', 0],
    ['no guess', null],
  ])('marks only the target after %s', (_, guess) => {
    show({ ...SCORED, guess })
    expect(marks().filter(([state]) => state !== '')).toEqual([['is-target', 'Target']])
  })

  // Ticket 09, Scenario 5.
  it.each([
    [1, 0, '1 of 1 vote was correct'],
    [0, 1, '0 of 1 vote was correct'],
    [0, 2, '0 of 2 votes were correct'],
  ])('counts %i correct and %i incorrect votes as "%s"', (correctVotes, incorrectVotes, text) => {
    show({ ...SCORED, correctVotes, incorrectVotes })
    expect(screen.getByText(text)).toBeTruthy()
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
    expect(screen.getByText('Waiting for Grumpy Tiger...')).toBeTruthy()
  })
})

describe('leaderboard (ticket 14)', () => {
  const openBoard = () => fireEvent.click(screen.getByRole('button', { name: 'View leaderboard' }))

  // Scenarios 11–15.
  it('opens on the results and switches to the leaderboard and back', () => {
    show(SCORED)
    expect(screen.getByText('Noble Owl was the guesser')).toBeTruthy()
    openBoard()
    expect(screen.getByRole('heading', { level: 1, name: 'After round 4' })).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Leaderboard' })).toBeTruthy()
    expect(screen.queryByText('Noble Owl was the guesser')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'View round results' }))
    expect(screen.getByRole('heading', { level: 1, name: 'Round 4 results' })).toBeTruthy()
  })

  // Scenarios 16–20.
  it('shows rank, handle, signed round change and total, with ties and departed players', () => {
    show(SCORED)
    openBoard()
    const rows = screen
      .getAllByRole('listitem')
      .map((row) => [...row.children].map((c) => c.textContent))
    expect(rows).toEqual([
      ['1.', 'Puzzled Panda', '+2', '8'],
      ['1.', 'Grumpy Tiger (you)', '+2', '8'],
      ['3.', 'Jaunty Fox', '0', '7'],
      ['4.', 'Noble Owl (left)', '\u22122', '3'],
    ])
    // The change and the total are told apart for screen readers too.
    expect(screen.getAllByLabelText('Total 8')).toHaveLength(2)
    expect(screen.getAllByLabelText('Round +2')).toHaveLength(2)
  })

  // Scenarios 21 and 22.
  it('keeps Next round on the leaderboard, disabled with fewer than three connected players', () => {
    show(SCORED, 'p1', [
      player(1),
      player(2),
      { ...player(3), connected: false },
      { ...player(4), connected: false },
    ])
    openBoard()
    expect(screen.getByRole('button', { name: 'Next round' })).toHaveProperty('disabled', true)
    expect(screen.getByText('At least three players are needed to start.')).toBeTruthy()
  })
})

describe('voided by the session owner (ticket 18)', () => {
  // Scenarios 13, 14 and 17.
  it('shows no secrets and 0 points for a round voided before its results', () => {
    show({ ...VOIDED, voidedBy: 'owner' })
    expect(screen.getByText(OWNER_VOIDED_TEXT)).toBeTruthy()
    expect(screen.queryByText('The target was')).toBeNull()
    expect(screen.queryByText(/was the guesser/)).toBeNull()
    expect(screen.queryByRole('columnheader', { name: 'Voted for' })).toBeNull()
    for (const handle of HANDLES) expect(cells(handle).at(-1)).toBe('0')
    expect(screen.getByRole('button', { name: 'Next round' })).toBeTruthy()
  })

  // Scenarios 15–17.
  it('keeps the results of a round voided after they were shown, with 0 points', () => {
    const rows = SCORED.rows.map((r) => ({ ...r, points: 0 }))
    show({ ...SCORED, voided: true, voidedBy: 'owner', rows })
    expect(screen.getByText(OWNER_VOIDED_AFTER_TEXT)).toBeTruthy()
    expect(screen.getByText('Noble Owl was the guesser')).toBeTruthy()
    expect(cells('Grumpy Tiger')).toEqual(['Grumpy Tiger (you)', 'Noble Owl', '0'])
    expect(screen.queryByText(VOIDED_TEXT)).toBeNull()
    expect(screen.getByRole('button', { name: 'Next round' })).toBeTruthy()
  })
})

// Ticket 19: a round voided because a player left.
it('explains a round voided because a player left, with no secrets', () => {
  show({ ...VOIDED, voidedBy: 'departure' })
  expect(screen.getByText(DEPARTURE_VOIDED_TEXT)).toBeTruthy()
  expect(screen.queryByText('The target was')).toBeNull()
})
