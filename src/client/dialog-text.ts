import type { MenuAction } from '../shared/protocol.ts'

// The overflow menu's labels, in the menu's words (ticket 17, WF-11).
export const MENU_LABELS: Record<MenuAction, string> = {
  howToPlay: 'How to play',
  showJoinCode: 'Show join code',
  transferOwnership: 'Transfer ownership',
  leaveSession: 'Leave session',
  endSession: 'End session',
  returnToLobby: 'Back to lobby',
  closeVotingEarly: 'Close voting early',
  voidRound: 'Void round',
}

// The actions that run at once, with no confirmation (Scenario 14).
export const UNCONFIRMED: ReadonlySet<MenuAction> = new Set([
  'howToPlay',
  'showJoinCode',
  'returnToLobby',
])

export const NO_LONGER_AVAILABLE = 'This action is no longer available.'

// The transfer chooser (ticket 19, Scenarios 20 and 22).
export const NO_ELIGIBLE_PLAYERS = 'No other connected players are available.'
export const CHOSEN_DISCONNECTED = 'That player is no longer connected. Choose another player.'

export type Confirmation = { text: string; confirmLabel: string; destructive: boolean }

// The confirmation dialog's wording (WF-12, Scenarios 17–23). The confirm button repeats the menu
// option's name, except for Close voting early, whose button the ticket names Close voting.
export function confirmationFor(
  action: MenuAction,
  context: { isOwner: boolean; handle?: string },
): Confirmation | null {
  switch (action) {
    case 'leaveSession':
      return {
        text: context.isOwner
          ? 'Leave this session? Another player will become the owner if one is available. Your score stays on the leaderboard.'
          : 'Leave this session? You will no longer take part. Your score stays on the leaderboard.',
        confirmLabel: MENU_LABELS.leaveSession,
        destructive: false,
      }
    case 'endSession':
      return {
        text: 'End the session for everyone? The final leaderboard will be displayed.',
        confirmLabel: MENU_LABELS.endSession,
        destructive: true,
      }
    case 'closeVotingEarly':
      return {
        text: 'Close voting early? Unconfirmed responses will not count. Fewer than two valid insider votes voids the round.',
        confirmLabel: 'Close voting',
        destructive: false,
      }
    case 'voidRound':
      return {
        text: 'Void this round? No points will be awarded; any points already awarded for this round will be reversed.',
        confirmLabel: MENU_LABELS.voidRound,
        destructive: true,
      }
    case 'transferOwnership':
      return {
        text: `Make ${context.handle ?? 'this player'} the session owner? You will remain a player.`,
        confirmLabel: MENU_LABELS.transferOwnership,
        destructive: false,
      }
    default:
      return null
  }
}
