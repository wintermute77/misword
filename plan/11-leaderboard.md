# Step 11: ticket 14, the leaderboard and the controls between rounds

Ticket: `tickets/2026-12-15-1230/14-show-the-leaderboard-and-inter-round-controls-between-rounds/ticket.md`. Screens: WF-08A (round results) and WF-08B (leaderboard).

## Context

Ticket 13 added the reveal with the session owner's Next round. This ticket adds:
- the leaderboard, as a second view of the same screen between rounds
- Back to lobby for the session owner
- the wording the ticket fixes for the titles and the waiting status

## Decisions for you to review

1. **The server builds the leaderboard** (a back-end outcome in the ticket). In `interRound`, every view gets a `leaderboard` list. Each entry has: player ID, handle, rank, round change, session total, and whether the player has left.
   - Players are sorted by total, highest first. Tied players share a rank (1, 1, 3) and are listed alphabetically by handle, ignoring case.
   - Departed players stay on the list. The `players` list already drops them, so each entry carries its own handle.
   - The round change comes from ticket 13's `scoreRound`: 0 for everyone in a voided round, and 0 for a player who wasn't in the round.
2. **Back to lobby needs an overflow menu, which is ticket 17.**
   - **Recommended:** a minimal overflow menu now. A "More" button ("…") sits in the top bar, for the session owner, on this screen only. It opens a menu with one item, Back to lobby, and no confirmation dialog (Scenario 26). Ticket 17 then generalises it: every phase, everyone's items, How to play, and confirmation dialogs.
   - **The alternative:** a secondary Back to lobby button in the footer until ticket 17. That is simpler, but it doesn't meet Scenario 25, and ticket 17 would have to move it.
3. **Back to lobby is a new intent,** `returnToLobby { expectedRevision }`. It is refused with the reasons `not-owner`, `wrong-phase` (outside `interRound`) or `stale`.
   - It moves the phase to `lobby` and keeps the totals, the guesser history and the used item sets. The lobby already shows each player's total (Scenario 26).
   - Start game in the lobby then starts the next round number.
4. **Switching views.** "View leaderboard" and "View round results" swap the view within the same screen. Each player chooses for themselves, and the screen opens on the results every time a round ends (Scenario 11).
   - The ticket calls them links. They don't go to another page, so I'll use buttons styled as text links, which work with a keyboard the same way.
5. **Wording from the ticket and wireframe, which replaces some of ticket 13's:**
   - The title in the top bar is "Round 4 results" or "After round 4", replacing "Round 4 / Results".
   - The leaderboard heading is "Leaderboard".
   - Each entry reads "1. Sam" with "+2" for the round change, and the total "8" in larger, bold type, so the two are clearly different (Scenario 16).
   - Your own entry shows "(you)" after your handle.
   - Everyone but the session owner sees "Waiting for {owner's handle}...", replacing "Waiting for the next round" (Scenario 24).
6. **Proposed wording for a departed player:** "(left)" after their handle, in secondary text (Scenario 20). Please approve or change this. Nobody can leave until ticket 19, so for now only tests reach it.
7. **Next round** stays as it is from ticket 13. It needs three connected players and shows "At least three players are needed to start." (Scenario 22), and it appears on both views (Scenario 21).

## Changes

- **`src/game`, written test-first:**
  - `leaderboardFor(state)`: ranks, ties and departed players.
  - `returnToLobby(state, playerId, request)`.
  - The projection adds `leaderboard` in `interRound`.
- **`src/shared/protocol.ts`:** `LeaderboardEntry`, `SessionView.leaderboard`, and the `returnToLobby` intent.
- **`src/worker/session.ts`:** handles `returnToLobby` through `update`.
- **Client:**
  - `RevealScreen` becomes the between-rounds screen, with the results and leaderboard views, the new titles, the waiting status, and the owner's menu.
  - A small `OverflowMenu` component: a disclosure button with a menu, that closes on Escape or a tap outside.
  - Styles.

## Verification

| Scenario | Test |
|---|---|
| 1–5 | Game tests for `leaderboardFor`: the order, ties sharing a rank (8, 8, 7 gives 1, 1, 3), ties in alphabetical order, departed players kept and flagged, and a voided round giving 0 changes |
| 6, 7 | Existing `startRound` tests from `interRound` (ticket 05), plus a refusal for a player who isn't the session owner |
| 8–10 | Game tests: Back to lobby keeps totals, guesser counts and the boost list; refused for others, during a round, and when stale. Worker test: every view moves to the lobby |
| 11–20 | Client tests: opens on the results; switches both ways; the titles and links; rank, handle, change and total; signs; "(you)"; shared ranks; "(left)" |
| 21–24 | Client tests: Next round on both views for the session owner only, disabled with the hint for fewer than three connected players; "Waiting for Grumpy Tiger..." |
| 25, 26 | Client tests: the menu shows Back to lobby for the session owner only, and selecting it sends the intent with no dialog |
| 27 | Native buttons and the global `:focus-visible` style. A client test opens the menu by keyboard and closes it with Escape |

Then run `npm run check`, a three-player run through a round, the leaderboard and Back to lobby, and a check on the preview.
