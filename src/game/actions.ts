import { MENU_ACTIONS, type MenuAction } from '../shared/protocol.ts'
import { scoreRound } from './scoring.ts'
import { isParticipant, type SessionState } from './session.ts'

// The overflow menu's rules (ticket 17, UI spec WF-11): which actions a player may take in the
// current phase. The server checks every menu request against this table, and each player's
// view carries their list, so the menu and the server can't disagree.

const OWNER_ONLY: ReadonlySet<MenuAction> = new Set([
  'transferOwnership',
  'endSession',
  'returnToLobby',
  'closeVotingEarly',
  'voidRound',
])

function allowedInPhase(state: SessionState, action: MenuAction): boolean {
  switch (action) {
    case 'howToPlay':
    case 'leaveSession':
      return true
    case 'transferOwnership':
    case 'endSession':
      return state.phase === 'lobby' || state.phase === 'interRound'
    case 'returnToLobby':
      return state.phase === 'interRound'
    case 'closeVotingEarly':
      return state.phase === 'voting'
    case 'voidRound':
      // Between rounds, only a scored result that hasn't been voided already (ticket 18).
      if (state.phase === 'interRound') {
        return state.round !== null && !state.round.ownerVoid && !scoreRound(state.round).voided
      }
      return ['countdown', 'clues', 'voting'].includes(state.phase)
  }
}

// Every action the player may take, in menu order (Scenarios 7–11). None after the session ends,
// and none for a departed player (Scenario 6).
export function availableActions(state: SessionState, playerId: string): MenuAction[] {
  const player = state.players.find((p) => p.id === playerId)
  if (state.phase === 'ended' || !player || player.membership === 'departed') return []
  const isOwner = playerId === state.ownerId
  return MENU_ACTIONS.filter(
    (action) => (isOwner || !OWNER_ONLY.has(action)) && allowedInPhase(state, action),
  )
}

export type ActionRefusal = 'stale' | 'wrong-round' | 'not-owner' | 'wrong-phase'

// Why the server must refuse a menu request, or null if it may go ahead (ticket 17, Scenarios
// 1–4). A request between rounds names the revision it was based on: a repeat names one that
// its first copy has already moved on from, so it is stale too. During a round, private choices
// raise the revision without telling the session owner, so the round's own actions name the
// round instead (ticket 18). Leave names neither: a repeat finds the player already departed.
export function actionRefusal(
  state: SessionState,
  playerId: string,
  action: MenuAction,
  expected: { revision?: number; round?: number } = {},
): ActionRefusal | null {
  if (expected.revision !== undefined && expected.revision !== state.revision) return 'stale'
  if (expected.round !== undefined && expected.round !== state.round?.number) return 'wrong-round'
  if (OWNER_ONLY.has(action) && playerId !== state.ownerId) return 'not-owner'
  if (!availableActions(state, playerId).includes(action)) return 'wrong-phase'
  return null
}

// Whether the server can carry out the action today. Tickets 19 and 20 build the rest; each removes
// its case here when its handler lands, so the menu never offers an action that would fail.
function built(state: SessionState, playerId: string, action: MenuAction): boolean {
  switch (action) {
    case 'howToPlay':
    case 'returnToLobby':
    case 'closeVotingEarly':
    case 'voidRound':
      return true
    case 'leaveSession':
      // Ticket 19: the session owner, and players taking part in a round in progress.
      return playerId !== state.ownerId && !isParticipant(state, playerId)
    default:
      return false
  }
}

// The actions the player's menu shows.
export const offeredActions = (state: SessionState, playerId: string): MenuAction[] =>
  availableActions(state, playerId).filter((action) => built(state, playerId, action))
