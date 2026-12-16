import { describe, expect, it } from 'vitest'
import { actionRefusal, availableActions, offeredActions } from './actions.ts'
import { parseItemBank } from './items.ts'
import { projectFor } from './projection.ts'
import {
  COUNTDOWN_MS,
  addPlayer,
  confirmChoice,
  connect,
  createSession,
  endClues,
  endCountdown,
  leaveSession,
  returnToLobby,
  startRound,
  type SessionState,
} from './session.ts'

const BANK = parseItemBank(
  'category,difficulty,item_1,item_2,item_3,item_4,item_5\n' +
    'Mixed,easy,Candle,Lighthouse,Campfire,Torch,Sun\n',
)

const ok = <T extends { ok: boolean }>(result: T) => {
  if (!result.ok) throw new Error(JSON.stringify(result))
  return (result as T & { ok: true; state: SessionState }).state
}

// The same session in each phase: p1 owns it, p1–p3 take part, and 'late' is waiting during
// the round.
function phases() {
  let lobby = createSession({
    sessionId: 's1',
    code: '0042',
    owner: { id: 'p1', handle: 'Owner', icon: '🐼' },
    now: 0,
  })
  for (const id of ['p2', 'p3']) lobby = ok(addPlayer(lobby, { id, handle: id, icon: '🦊' }, 0))
  for (const id of ['p1', 'p2', 'p3']) lobby = connect(lobby, { connectionId: id, playerId: id })
  let countdown = ok(
    startRound(lobby, { playerId: 'p1', expectedRevision: lobby.revision }, 0, {
      bank: BANK,
      random: () => 0.5,
    }),
  )
  countdown = ok(addPlayer(countdown, { id: 'late', handle: 'Late', icon: '🦉' }, 0))
  const clues = endCountdown(countdown, COUNTDOWN_MS)
  const voting = ok(endClues(clues, 'p1', { round: 1 }))
  // Everyone confirms, so the round is scored and its result can be voided (ticket 18).
  let interRound = voting
  const guesser = voting.round!.guesserId
  for (const id of voting.round!.participants) {
    const choice = id === guesser ? { round: 1, index: 0 } : { round: 1, playerId: guesser }
    interRound = ok(confirmChoice(interRound, id, choice))
  }
  const ended: SessionState = { ...interRound, phase: 'ended' }
  return { lobby, countdown, clues, voting, interRound, ended }
}

describe('availableActions (ticket 17)', () => {
  const p = phases()

  // Scenario 7.
  it('offers other players How to play and Leave session in every phase before the end', () => {
    for (const state of [p.lobby, p.countdown, p.clues, p.voting, p.interRound]) {
      expect(availableActions(state, 'p2')).toEqual(['howToPlay', 'leaveSession'])
    }
    expect(availableActions(p.clues, 'late')).toEqual(['howToPlay', 'leaveSession'])
  })

  // Scenarios 8–11.
  it("gives the session owner each phase's actions, in menu order", () => {
    expect(availableActions(p.lobby, 'p1')).toEqual([
      'howToPlay',
      'transferOwnership',
      'leaveSession',
      'endSession',
    ])
    for (const state of [p.countdown, p.clues]) {
      expect(availableActions(state, 'p1')).toEqual(['howToPlay', 'leaveSession', 'voidRound'])
    }
    expect(availableActions(p.voting, 'p1')).toEqual([
      'howToPlay',
      'leaveSession',
      'closeVotingEarly',
      'voidRound',
    ])
    expect(availableActions(p.interRound, 'p1')).toEqual([
      'howToPlay',
      'transferOwnership',
      'leaveSession',
      'endSession',
      'returnToLobby',
      'voidRound',
    ])
  })

  // Scenario 6.
  it('offers nothing after the session ends, or to a departed player', () => {
    expect(availableActions(p.ended, 'p1')).toEqual([])
    expect(availableActions(p.ended, 'p2')).toEqual([])
    const left = ok(leaveSession(p.lobby, 'p2'))
    expect(availableActions(left, 'p2')).toEqual([])
  })
})

describe('actionRefusal (ticket 17)', () => {
  const p = phases()

  // Scenario 1.
  it('refuses owner-only actions from other players, whatever the phase', () => {
    for (const action of [
      'transferOwnership',
      'endSession',
      'returnToLobby',
      'closeVotingEarly',
      'voidRound',
    ] as const) {
      for (const state of [p.lobby, p.voting, p.interRound]) {
        expect(actionRefusal(state, 'p2', action, { revision: state.revision })).toBe('not-owner')
      }
    }
  })

  // Scenario 2.
  it("refuses the session owner's actions outside their phases", () => {
    expect(actionRefusal(p.lobby, 'p1', 'returnToLobby', { revision: p.lobby.revision })).toBe(
      'wrong-phase',
    )
    expect(actionRefusal(p.clues, 'p1', 'closeVotingEarly', { revision: p.clues.revision })).toBe(
      'wrong-phase',
    )
    expect(actionRefusal(p.voting, 'p1', 'endSession', { revision: p.voting.revision })).toBe(
      'wrong-phase',
    )
    expect(actionRefusal(p.ended, 'p1', 'leaveSession', { revision: p.ended.revision })).toBe(
      'wrong-phase',
    )
    expect(
      actionRefusal(p.interRound, 'p1', 'returnToLobby', { revision: p.interRound.revision }),
    ).toBeNull()
  })

  // Scenarios 3 and 4: a request based on an earlier state, or a repeat of one already applied,
  // names an old revision.
  it('refuses a stale or repeated request', () => {
    const state = p.interRound
    expect(actionRefusal(state, 'p1', 'returnToLobby', { revision: state.revision - 1 })).toBe(
      'stale',
    )
    const lobby = ok(returnToLobby(state, 'p1', { expectedRevision: state.revision }))
    expect(returnToLobby(lobby, 'p1', { expectedRevision: state.revision })).toEqual({
      ok: false,
      reason: 'stale',
    })
    // Ticket 18: the round's own actions name the round instead.
    expect(actionRefusal(p.voting, 'p1', 'closeVotingEarly', { round: 2 })).toBe('wrong-round')
  })
})

describe('offeredActions (ticket 17)', () => {
  const p = phases()

  // Until tickets 19 and 20 build them, the server can't carry out transfer, end, or a leave
  // by the session owner or a participant mid-round. The menu leaves them out.
  it('offers only the actions the server can carry out today', () => {
    expect(offeredActions(p.interRound, 'p1')).toEqual(['howToPlay', 'returnToLobby', 'voidRound'])
    expect(offeredActions(p.voting, 'p1')).toEqual(['howToPlay', 'closeVotingEarly', 'voidRound'])
    expect(offeredActions(p.lobby, 'p2')).toEqual(['howToPlay', 'leaveSession'])
    expect(offeredActions(p.clues, 'p2')).toEqual(['howToPlay'])
    expect(offeredActions(p.clues, 'late')).toEqual(['howToPlay', 'leaveSession'])
  })

  it('is sent to each player in their view', () => {
    expect(projectFor(p.interRound, 'p1').actions).toEqual([
      'howToPlay',
      'returnToLobby',
      'voidRound',
    ])
    expect(projectFor(p.lobby, 'p2').actions).toEqual(['howToPlay', 'leaveSession'])
    expect(projectFor(p.ended, 'p2').actions).toEqual([])
  })
})
