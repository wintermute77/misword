# Step 15: ticket 19, leave a session and transfer session ownership

## Context

Ticket 15 let waiting players leave, and only between rounds or while waiting. Ticket 19 lets everyone leave in any phase, including the session owner, with effects on a round in progress. It adds Transfer ownership, and it makes ownership pass automatically when the session owner leaves or stays disconnected. The grace period is 60 seconds (agreed defaults in `CLAUDE.md`).

## Decisions for you to review

1. **One rule settles ownership, run after every change.** `settleOwnership(state, now)` checks whether the session owner is gone. The owner is gone if they have departed, or if they have been disconnected for 60 seconds. If the owner is gone, ownership passes to the earliest-joined connected active player. If there is none and a round is in progress, the earliest-joined connected waiting player gets it, after the round is voided and they become active (Scenarios 14 and 15). If nobody is connected, the session stays without a present owner, and the first player to reconnect gets it (Scenario 16). The server runs it after a leave, a connect, a disconnect and the alarm, so Scenarios 12–16 share one rule and one set of tests.
   - The state gains `ownerAwaySince`, set when the session owner's last socket closes and cleared when they reconnect. The alarm covers the 60 seconds only while someone else is connected, because otherwise nobody could take over.
   - If the session owner reconnects after the transfer, they come back as an ordinary player.

2. **A round voided because a player left needs its own message.** The ticket doesn't word it. I propose "A player left, so this round has been voided. No points were awarded." This message covers a guesser who leaves, a participant who leaves during the countdown, and the void in Scenario 14. Like the session owner's void, the result shows no secrets.

3. **A participant who leaves stays in the round.** Their row stays in the speaking order, labelled "(left)", and insiders can still choose them as a suspect. Their confirmed vote still counts (Scenario 6). Voting then needs the session owner's early close, because the player who left never confirms (Scenario 7). Round views will carry the handles of participants who left, because the player list leaves them out (ticket 05). The results and leaderboard will use their real handle instead of "Departed player".

4. **When the last player leaves, the session ends** (phase `ended`, Scenario 8). Nobody is left to see it. Joining it is refused with the existing "ended" error. Ticket 20 adds the final leaderboard, and ticket 21 frees the session code on expiry.

5. **The transfer chooser (WF-12) is a dialog that lists connected active players other than the session owner.** Choosing a player opens the confirmation "Make <handle> the session owner? You will remain a player." If that player disconnects before the confirm, the dialog goes back to the chooser with "That player is no longer connected. Choose another player." The server checks again and refuses a transfer to anyone ineligible (Scenarios 11, 21 and 22). With nobody to choose, the chooser shows "No other connected players are available."

## Changes

- `src/game/session.ts`: `leaveSession` for anyone, with the round effects (Scenarios 3–7) and the last-departure end (Scenario 8). `transferOwnership(state, playerId, {playerId, expectedRevision})`. `settleOwnership(state, now)`. `disconnect` takes `now` for `ownerAwaySince`. `nextDeadline` includes the owner's grace deadline.
- `src/game/round.ts`: `ownerVoid` becomes `voidedBy: 'owner' | 'departure' | null` plus `voidedIn` (the phase), so the results can say why.
- `src/game/actions.ts`: Leave and Transfer ownership become offered. Only End session (ticket 20) stays hidden.
- `src/shared/protocol.ts`: the `transferOwnership` intent; `RoundView.left` with `{id, handle, icon}` for participants who left; `ResultView.voidedBy` gains `'departure'`.
- `src/worker/session.ts`: the transfer handler; `settleOwnership` after connect, disconnect, leave and the alarm; the stored-state defaults.
- Client: `TransferChooser.tsx` (new), wired into `useSessionMenu`; the "(left)" label in the speaking order; the new void message; departed handles from the leaderboard.

## Verification

- `game`, written first: a leave in each phase and role (Scenarios 1–7); the last departure (8); a transfer and each refusal (10 and 11); `settleOwnership` for the owner leaving, staying away past 60 seconds, coming back within it, the waiting-player case and the reconnect case (12–16).
- `worker`: rejoining after leaving makes a new player on 0 (Scenario 9); the alarm passes ownership after the grace period; a transfer reaches every player.
- `client`: the chooser, its empty text, its refresh with the notice, keyboard use (Scenarios 19–22 and 25); owner controls follow the view (Scenarios 17, 23 and 24); the "(left)" label; the new void message.
- `npm run check`, then the dev server and the preview with three or more players, including the session owner leaving mid-round.
