import { describe, expect, it } from 'vitest'
import type { PlayerView, ResultView, SessionView } from '../shared/protocol.ts'
import { snapshotEvents } from './analytics-events.ts'

const player = (n: number, extra: Partial<PlayerView> = {}): PlayerView => ({
  id: `p${n}`,
  membership: 'active',
  handle: `Secret Handle ${n}`,
  icon: '🐼',
  score: 0,
  isOwner: n === 1,
  connected: true,
  ...extra,
})

const view = (extra: Partial<SessionView> = {}): SessionView => ({
  sessionId: 'secret-session-id',
  code: '0042',
  phase: 'lobby',
  revision: 1,
  you: 'p1',
  roundNumber: 0,
  inRound: false,
  round: null,
  result: null,
  leaderboard: null,
  final: null,
  countdownEndsAt: null,
  players: [1, 2, 3].map((n) => player(n)),
  actions: [],
  ...extra,
})

const scored = (extra: Partial<ResultView> = {}): ResultView => ({
  number: 1,
  voided: false,
  voidedBy: null,
  items: ['Secret Item A', 'B', 'C', 'D', 'E'],
  targetIndex: 2,
  guesserId: 'p3',
  guess: 2,
  correctVotes: 1,
  incorrectVotes: 1,
  rows: [
    { playerId: 'p1', votedFor: 'p3', points: 1 },
    { playerId: 'p2', votedFor: 'p1', points: 0 },
    { playerId: 'p3', votedFor: null, points: 2 },
  ],
  ...extra,
})

// One full round, as the session owner's client sees it.
const lobby = view()
const countdown = view({ phase: 'countdown', revision: 2, roundNumber: 1, inRound: true })
const clues = view({ phase: 'clues', revision: 3, roundNumber: 1, inRound: true })
const reveal = view({ phase: 'interRound', revision: 4, roundNumber: 1, result: scored() })
const ended = view({
  phase: 'ended',
  revision: 5,
  roundNumber: 1,
  final: { winnerIds: ['p3'], roundsScored: 1 },
})

describe('snapshotEvents', () => {
  it('reports one full round, once, from the session owner', () => {
    const sequence = [lobby, countdown, clues, reveal, ended]
    const events = sequence.flatMap((next, i) => snapshotEvents(sequence[i - 1] ?? null, next))
    expect(events).toEqual([
      { event: 'round_start', round_number: 1, player_count: 3 },
      {
        event: 'round_complete',
        round_number: 1,
        player_count: 3,
        correct_votes: 1,
        incorrect_votes: 1,
        target_found: true,
      },
      { event: 'session_end', rounds_scored: 1, player_count: 3 },
    ])
  })

  it('never includes the session ID, code, handles, player IDs or items', () => {
    const sequence = [lobby, countdown, clues, reveal, ended]
    const text = JSON.stringify(
      sequence.flatMap((n, i) => snapshotEvents(sequence[i - 1] ?? null, n)),
    )
    for (const secret of ['secret-session-id', '0042', 'Secret Handle', '"p1"', 'Secret Item']) {
      expect(text).not.toContain(secret)
    }
  })

  it('reports nothing from a player who is not the session owner', () => {
    const asP2 = (v: SessionView) => ({ ...v, you: 'p2' })
    expect(snapshotEvents(asP2(lobby), asP2(countdown))).toEqual([])
    expect(snapshotEvents(asP2(clues), asP2(reveal))).toEqual([])
  })

  it('reports nothing for the first snapshot, such as after a reload mid-round', () => {
    expect(snapshotEvents(null, reveal)).toEqual([])
  })

  it('reports nothing again when a later snapshot repeats the same result', () => {
    expect(snapshotEvents(reveal, { ...reveal, revision: 9 })).toEqual([])
  })

  it('reports a missed target', () => {
    const missed = { ...reveal, result: scored({ guess: 0 }) }
    expect(snapshotEvents(clues, missed)).toContainEqual(
      expect.objectContaining({ event: 'round_complete', target_found: false }),
    )
  })

  it('reports a voided round with its reason', () => {
    const voided = {
      ...reveal,
      result: scored({ voided: true, voidedBy: 'owner', guess: null, targetIndex: null }),
    }
    expect(snapshotEvents(clues, voided)).toEqual([
      { event: 'round_void', round_number: 1, reason: 'owner' },
    ])
  })
})

describe('ownership transfer', () => {
  // p1 owned the session; p2 owns it now, and p2's client reports it.
  const handedTo = (players: PlayerView[]) => view({ you: 'p2', revision: 2, players })

  it('is manual when the old owner is still here and connected', () => {
    const next = handedTo([player(1, { isOwner: false }), player(2, { isOwner: true }), player(3)])
    expect(snapshotEvents({ ...lobby, you: 'p2' }, next)).toEqual([
      { event: 'ownership_transfer', trigger: 'manual' },
    ])
  })

  it('is automatic when the old owner left the session', () => {
    const next = handedTo([player(2, { isOwner: true }), player(3)])
    expect(snapshotEvents({ ...lobby, you: 'p2' }, next)).toEqual([
      { event: 'ownership_transfer', trigger: 'automatic' },
    ])
  })

  it('is automatic when the old owner stayed disconnected past the grace period', () => {
    const next = handedTo([
      player(1, { isOwner: false, connected: false }),
      player(2, { isOwner: true }),
      player(3),
    ])
    const prev = {
      ...lobby,
      you: 'p2',
      players: [player(1, { connected: false }), player(2), player(3)],
    }
    expect(snapshotEvents(prev, next)).toEqual([
      { event: 'ownership_transfer', trigger: 'automatic' },
    ])
  })

  it('is reported only by the new owner', () => {
    const next = view({
      revision: 2,
      players: [player(1, { isOwner: false }), player(2, { isOwner: true }), player(3)],
    })
    expect(snapshotEvents(lobby, { ...next, you: 'p3' })).toEqual([])
  })
})
