# Step 14: ticket 18, close voting early and void a round

## Context

Ticket 18 builds two of the session owner's menu actions from ticket 17: Close voting early (voting only) and Void round (countdown, clues, voting, and the latest result between rounds). Most of the scoring already exists: `closeVoting` scores only confirmed choices and voids a round with fewer than two valid votes (ticket 13). The new work is voiding by the session owner, reversing a revealed round exactly once, and the two new void messages.

## Decisions for you to review

1. **When an item set counts as used (a conflict between documents).** Scenario 6 says that the item set of a round voided "before the reveal" becomes available again. The design document says that item sets shown to players in a voided round stay used. Today a set is marked used when the clue phase starts, which is when players first see the items.
   - **Recommended:** read "the reveal" in Scenario 6 as the moment the items are shown. A round voided during the countdown frees its set, because nobody has seen it. A round voided during the clues or voting keeps its set used. This meets both documents. The countdown case needs one change: the next round must not skip that set as "the previous round's set".
   - **Alternative:** follow Scenario 6 literally, so that any round voided before the results frees its set, even though the players have seen its items.

2. **These two requests name the round, not the revision.** The server raises the revision for each player's private choice, but it tells only that player (ticket 11). The session owner's revision therefore falls behind during the clues and voting, and a request based on the revision would be refused as stale. `closeVotingEarly` and `voidRound` carry `round` instead, like `endClues` does.
   - A repeat is still refused. After an early close the phase is no longer voting, and a voided round can't be voided again (Scenario 10).
   - Earlier rounds can't be voided, because the request must name the current round (Scenario 11).

3. **A bug from ticket 17, to fix here.** The same lag affects `leaveSession`. A waiting player who taps Leave during the clues or voting can be refused as stale. They then stay in the session and have to tap again. I'll remove the revision check from Leave. A repeated Leave is still refused, because the player has already departed. Back to lobby keeps its revision check, because between rounds every change reaches everyone.

4. **The results after a revealed round is voided.** The target, guesser, guess and votes stay visible (Scenario 15). Every points column shows 0, to match the leaderboard, where the round's change becomes 0 and the totals drop by the round's points.

## Changes

- `src/game/round.ts`: `Round` gains `voidedBy: 'owner' | null` and `revealedVoid: boolean` (voided after its results were shown), and `boostedBefore: string[]`, the voting modifiers before the round was scored. Defaults are filled in by `load()` for stored sessions.
- `src/game/session.ts`:
  - `closeVotingEarly(state, playerId, {round})` checks the menu rules and calls `closeVoting`.
  - `voidRound(state, playerId, {round})`. During a round, it clears every choice, gives no points, applies `recordVoidedRound`, makes waiting players active and moves to `interRound`. Between rounds, it takes away each player's points for the round, lowers the guesser's count by one, restores the voting modifiers saved before the round, and marks the round voided. The used item sets stay as they are.
  - `leaveSession` no longer takes `expectedRevision`.
- `src/game/actions.ts`: `voidRound` isn't available between rounds once the round is voided. `closeVotingEarly` and `voidRound` become offered actions, and the revision check moves out of `actionRefusal` into the actions that use it.
- `src/game/scoring.ts`: one `roundPoints(round)` gives 0 for everyone once the session owner has voided the round. The results and the leaderboard both use it.
- `src/shared/protocol.ts`: the intents `closeVotingEarly` and `voidRound`, each with `round`; `ResultView` gains `voidedBy: 'votes' | 'owner' | null`. A voided result hides its secrets, unless the round was voided after its results were shown.
- `src/worker/session.ts`: handlers for both intents, through `update`.
- Client: the menu sends both intents. The results show "The session owner voided this round. No points were awarded." or "The session owner voided this round. Its points have been removed." The current void text stays for a round voided for too few votes.

## Verification

- `game`, written first: an early close with two or more confirmed votes is scored, and a missing guess counts as wrong; an early close with fewer is voided; unconfirmed choices count as missing (Scenarios 1–3). A void in each round phase gives no points, clears the choices, leaves the selection history alone and moves on (Scenarios 4 and 5). The item set rule chosen in decision 1 (Scenarios 6 and 9). A void after the results restores the totals, guesser counts and modifiers, and a second void is refused (Scenarios 7, 8 and 10). A void naming an earlier round is refused (Scenario 11). Projections hide the secrets for a void before the results and keep them after.
- `worker`: early close and void reach every player; a repeated void is refused; a waiting player can leave during voting after other players' choices.
- `client`: both void messages, no secrets and 0 points before the results, results kept after, and Next round for the session owner (Scenarios 12–17).
- `npm run check`, then the dev server and the preview with three or more players.
