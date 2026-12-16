import { describe, expect, it } from 'vitest'
import { parseItemBank } from './items.ts'
import {
  COUNTDOWN_MS,
  ENDED_RETENTION_MS,
  IDLE_RETENTION_MS,
  PERMANENT_DISCONNECT_MS,
  addPlayer,
  confirmChoice,
  connect,
  createSession,
  disconnect,
  endClues,
  endCountdown,
  endSession,
  expiresAt,
  leaveSession,
  nextDeadline,
  settle,
  startRound,
  touch,
  type SessionState,
} from './session.ts'

// Ticket 21: permanent disconnection during a round, and session expiry.

const BANK = parseItemBank(
  'category,difficulty,item_1,item_2,item_3,item_4,item_5\n' +
    'Mixed,easy,Candle,Lighthouse,Campfire,Torch,Sun\n',
)

const ok = <T extends { ok: boolean }>(result: T) => {
  if (!result.ok) throw new Error(JSON.stringify(result))
  return (result as T & { ok: true; state: SessionState }).state
}

// p1 owns the session; p1–p4 are connected as cN.
function lobby() {
  let state = createSession({
    sessionId: 's1',
    code: '0042',
    owner: { id: 'p1', handle: 'Owner', icon: '🐼' },
    now: 0,
  })
  for (const id of ['p2', 'p3', 'p4'])
    state = ok(addPlayer(state, { id, handle: `Player ${id}`, icon: '🦊' }, 0))
  for (const id of ['p1', 'p2', 'p3', 'p4'])
    state = connect(state, { connectionId: `c${id}`, playerId: id })
  return state
}
const clues = () => {
  const state = lobby()
  const started = startRound(state, { playerId: 'p1', expectedRevision: state.revision }, 0, {
    bank: BANK,
    random: () => 0.3,
  })
  return endCountdown(ok(started), COUNTDOWN_MS)
}
const voting = () => ok(endClues(clues(), 'p1', { round: 1 }))
const guesserOf = (state: SessionState) => state.round!.guesserId
// Insiders other than the session owner, who must stay to run the round.
const insidersOf = (state: SessionState) =>
  state.round!.participants.filter((id) => id !== guesserOf(state) && id !== 'p1')
const away = (state: SessionState, id: string, now: number) => disconnect(state, `c${id}`, now)
const confirm = (state: SessionState, id: string) =>
  ok(
    confirmChoice(state, id, {
      round: 1,
      ...(id === guesserOf(state) ? { index: 0 } : { playerId: guesserOf(state) }),
    }),
  )
const awaySince = (state: SessionState, id: string) =>
  state.players.find((p) => p.id === id)!.awaySince

describe('away times (ticket 21)', () => {
  it('starts when the last socket closes and clears on connect', () => {
    let state = connect(lobby(), { connectionId: 'cp2b', playerId: 'p2' })
    state = away(state, 'p2', 10)
    expect(awaySince(state, 'p2')).toBeNull()
    state = disconnect(state, 'cp2b', 20)
    expect(awaySince(state, 'p2')).toBe(20)
    state = connect(state, { connectionId: 'cp2c', playerId: 'p2' })
    expect(awaySince(state, 'p2')).toBeNull()
  })
})

describe('permanent disconnection during a round (ticket 21)', () => {
  // Scenarios 5 and 8.
  it('voids the round once the guesser has been away for 2 minutes', () => {
    const start = clues()
    const gone = away(start, guesserOf(start), 1000)
    const before = settle(gone, 1000 + PERMANENT_DISCONNECT_MS - 1)
    expect(before.phase).toBe('clues')
    expect(before.round!.participants).toContain(guesserOf(start))
    const after = settle(gone, 1000 + PERMANENT_DISCONNECT_MS)
    expect(after.phase).toBe('interRound')
    expect(after.round!.voided).toEqual({ by: 'disconnection', in: 'clues' })
  })

  // Scenario 6.
  it('stops an unconfirmed insider who is gone from holding voting open', () => {
    let state = voting()
    const [gone, ...rest] = insidersOf(state)
    state = away(state, gone!, 1000)
    for (const id of [guesserOf(state), 'p1', ...rest]) state = confirm(state, id)
    expect(settle(state, 1000 + PERMANENT_DISCONNECT_MS - 1).phase).toBe('voting')
    const closed = settle(state, 1000 + PERMANENT_DISCONNECT_MS)
    expect(closed.phase).toBe('interRound')
    expect(closed.round!.suspects[gone!]).toBeUndefined()
    expect(closed.roundsScored).toBe(1)
  })

  // Scenario 7.
  it('keeps a confirmed vote from an insider who is gone', () => {
    let state = voting()
    const [gone] = insidersOf(state)
    state = away(confirm(state, gone!), gone!, 1000)
    const later = settle(state, 1000 + PERMANENT_DISCONNECT_MS)
    expect(later.phase).toBe('voting')
    state = confirm(confirm(later, guesserOf(state)), 'p1')
    for (const id of insidersOf(state).slice(1)) state = confirm(state, id)
    expect(state.phase).toBe('interRound')
    expect(state.round!.suspects[gone!]).toBe(guesserOf(state))
  })

  it('treats a player who left like one who is gone', () => {
    let state = voting()
    const [gone, ...rest] = insidersOf(state)
    state = ok(leaveSession(state, gone!, 1000))
    for (const id of [guesserOf(state), 'p1', ...rest]) state = confirm(state, id)
    expect(settle(state, 1000 + PERMANENT_DISCONNECT_MS).phase).toBe('interRound')
  })

  it('schedules the 2-minute deadlines during a round only', () => {
    const start = clues()
    const gone = away(start, guesserOf(start), 1000)
    expect(nextDeadline(gone, 1000)).toBe(1000 + PERMANENT_DISCONNECT_MS)
    // Between rounds, only expiry is pending.
    const between = away(lobby(), 'p2', 1000)
    expect(nextDeadline(between, 1000)).toBe(expiresAt(between))
  })
})

describe('expiry (ticket 21)', () => {
  // Scenario 12.
  it('expires 24 hours after the last change, or 1 hour after the session ended', () => {
    const state = touch(lobby(), 5000)
    expect(expiresAt(state)).toBe(5000 + IDLE_RETENTION_MS)
    const ended = touch(ok(endSession(state, 'p1', { expectedRevision: state.revision })), 9000)
    expect(expiresAt(ended)).toBe(9000 + ENDED_RETENTION_MS)
    // Later changes, such as a reconnect, don't move the end time.
    const later = touch(connect(ended, { connectionId: 'x', playerId: 'p2' }), 20_000)
    expect(expiresAt(later)).toBe(9000 + ENDED_RETENTION_MS)
  })

  it('leaves out deadlines that have passed, so the alarm never loops', () => {
    const state = touch(away(lobby(), 'p1', 0), 0)
    expect(nextDeadline(state, 10 * 60_000)).toBe(expiresAt(state))
    expect(nextDeadline(state, expiresAt(state))).toBeNull()
  })
})
