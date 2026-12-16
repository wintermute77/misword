# Step 16: ticket 20, end the session and show the final leaderboard

## Context

Ticket 20 adds the last menu action, End session, and the session complete screen (WF-10). Much of it already holds: the `ended` phase refuses joins and new rounds (Scenarios 7 and 8), the leaderboard already ranks ties and keeps departed players (ticket 14), and the server sends nothing to anyone without a credential (Scenario 10).

## Decisions for you to review

1. **The server counts scored rounds.** The state gains `roundsScored`. Closing voting with a scored result adds one; voiding a revealed result takes it off. This gives the "<rounds> rounds" figure, which leaves voided rounds out (Scenario 13). It also decides whether there is a winner at all (Scenarios 5, 6 and 15). Sessions stored before this change start at 0, so a session already in progress would show "No rounds were played." if it ended now. With nothing announced, I'll accept that.

2. **A player who left can be a winner.** Their total stays on the leaderboard (Scenario 3), so if it is the highest, they are named among the winners, labelled "(left)" on the leaderboard.

3. **The wording uses singular forms where they apply:** "1 point / 1 round" rather than "1 points / 1 rounds". Otherwise it follows Scenarios 12, 14 and 15 exactly.

4. **Return home only navigates.** The browser keeps the credential, so opening the session link again shows the same final leaderboard, and nothing is sent to the server (Scenario 9). The menu shows nothing after the end (ticket 17, Scenario 6), so a player can't leave an ended session by mistake. Ticket 21 handles expiry, which removes ended sessions after an hour.

## Changes

- `src/game/session.ts`: `endSession(state, playerId, {expectedRevision})` for the session owner in the lobby or between rounds, through the ticket 17 rules table. `roundsScored` is kept by `closeVoting` and `voidRound`.
- `src/game/actions.ts`: End session becomes offered, so `offeredActions` and its `built` filter go away.
- `src/game/projection.ts` and `src/shared/protocol.ts`: in the `ended` phase, `leaderboard` is sent, and a new `final: { winnerIds, roundsScored } | null` names the winners (empty when no round was scored).
- `src/worker/session.ts`: the `endSession` handler.
- Client:
  - `SessionCompleteScreen.tsx` (new, WF-10): "Session complete", the winners line, the points and rounds line, the final leaderboard (rank, handle, total, "(left)"), and Return home. No start, next round or invitation controls (Scenario 18).
  - `Leaderboard` moves out of `RevealScreen.tsx` so both screens use it; the final one hides the round change.
  - `LobbyPage.tsx` routes the `ended` phase to the new screen and announces "Session complete" (Scenario 20).
  - The menu sends `endSession`.

## Verification

- `game`, written first: ending in the lobby and between rounds, and the refusals during a round and from other players (Scenarios 1 and 2); departed players and shared ranks in the final view (3 and 4); winners, ties, and no winner without a scored round (5 and 6); the rounds count after a voided round (13); no joins or rounds after the end (7 and 8).
- `worker`: End session reaches every player, and a socket without a valid credential gets nothing (Scenario 10).
- `client`: the screen's wording for one winner, tied winners and no rounds (12–15); the leaderboard columns and labels (16 and 17); no further controls (18); Return home (19); the announcement (20).
- `npm run check`, then the dev server and the preview with three or more players.
