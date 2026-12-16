# Step 12: ticket 15, players who join during a round wait for the next round

Ticket: `tickets/2026-12-15-1230/15-let-players-who-join-during-a-round-wait-for-the-next-round/ticket.md`. Screen: WF-09 (late joiner).

## Context

Most of this ticket already exists:
- Joining during a round makes a waiting player (ticket 04).
- Waiting players get no round data (ticket 10) and can edit their identity (ticket 06).
- Waiting players become active when voting closes (tickets 12 and 13).
- Disconnected players are left out of a new round (ticket 05).

This ticket adds tests at the payload level for those rules, and three changes.

## Decisions for you to review

1. **Only the round's participants get its results (Scenario 16).** This reverses ticket 13's decision 4, as the Product Owner's answer on this ticket says.
   - Everyone else in the session gets the leaderboard only. That covers former waiting players, and players who join between rounds or were left out of the round.
   - Their screen between rounds opens on "After round N", with no "View round results" link. The session owner's Next round and Back to lobby are unchanged.
2. **Leave session (Scenarios 10 and 13).** Leaving is ticket 19, which also covers ownership transfer and players leaving mid-round. I see two options:
   - **Recommended:** a minimal leave now, for players who carry no risk. That means a player who isn't the session owner and isn't taking part in a round in progress, which covers everyone who sees the late-joiner screen.
     - The server marks the player departed, deletes their credential, and closes their sockets.
     - The browser forgets the stored credential and goes to the start page.
     - It needs no confirmation, because a waiting player has nothing to lose. Ticket 17 adds confirmation dialogs.
     - Ticket 19 extends the leave to the session owner and to participants. Until then, a session owner who is left out of a round has no Leave button.
   - **The alternative:** a Leave session button that does nothing until ticket 19. I don't recommend that.
3. **Wording from the wireframe.**
   - "A round is in progress" becomes "Round 3 is in progress" (Scenario 10).
   - The top bar keeps "Misword / {code}" (Scenario 8).
   - The order follows WF-09: "You're in!", your icon and handle, "Round N is in progress", "You join when the next round begins.", then Edit identity and Leave session.

## Changes

- **`src/game`, written test-first:**
  - `leaveSession(state, playerId)`: refused with `owner` or `in-round` until ticket 19.
  - The projection sends `result` only to the round's participants.
- **`src/shared/protocol.ts`:** the `leaveSession` intent.
- **`src/worker/session.ts`:**
  - Handles `leaveSession`: deletes the player's credential hash, saves the state, closes that player's sockets with a "left" close code, and broadcasts.
  - A departed player's old credential is refused, like any unknown credential.
- **Client:**
  - The waiting screen's wording and order, plus Leave session.
  - When the socket closes with the "left" code, the browser forgets the credential and goes to `/`.
  - The between-rounds screen shows the leaderboard on its own when there is no result.

## Verification

| Scenario | Test |
|---|---|
| 1–3 | Game tests: joining in each round phase makes a waiting player; joining in the lobby or between rounds makes an active player; a new player starts at 0 with a guesser count of 0 |
| 4 | Payload test: in the countdown, clues and voting, a waiting player's view holds no items, target, role, choice or count, even after others have chosen and confirmed |
| 5 | The existing ticket 06 test for a waiting player's identity change |
| 6, 15 | Game test: a waiting player becomes active when a round is scored, and when it is voided through `closeVoting` |
| 7 | Game test: a former waiting player who disconnects is left out of the next round |
| 8–13, 18 | Client tests: the WF-09 wording with the round number, the code, the handle and icon; Edit identity opens the sheet; Leave session sends the intent. All are native buttons |
| 14 | Client test: a session owner left out of the round sees the late-joiner screen and no round data, and has no Leave button until ticket 19 |
| 16 | Game test: a non-participant gets a leaderboard and no result. Client test: the leaderboard only, with no results link |
| 17 | Existing countdown tests: a former waiting player who takes part sees the countdown overlay |
| Leave | Worker test: after leaving, the player is departed, their sockets close, the others get a snapshot without them, and their credential is refused. Game tests cover the refusals |

Then run `npm run check`, a three-browser run with a fourth player who joins during a round, and a check on the preview.
